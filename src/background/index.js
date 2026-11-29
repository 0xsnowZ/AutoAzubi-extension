/**
 * index.js — Background Service Worker entry point.
 */
import {
  isUrlAllowed,
  validateExternalCrawlUrl,
  fetchWithSafeRedirects,
  readDecodedResponseText,
} from "./security.js";
import { GMAPS_BATCH_STATE_KEY, advanceQueueState } from "./queue.js";

const dispatchedQueueSteps = new Set();

function sendStartToTabWithRetry(tabId, payload, attemptsLeft = 12) {
  if (typeof chrome === "undefined" || !chrome.tabs || !chrome.tabs.sendMessage) return;
  chrome.tabs.sendMessage(tabId, payload, () => {
    if (chrome.runtime?.lastError && attemptsLeft > 0) {
      setTimeout(() => sendStartToTabWithRetry(tabId, payload, attemptsLeft - 1), 400);
    }
  });
}

function broadcastQueueProgress(queueState) {
  if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.sendMessage) return;
  const current = queueState.items?.[queueState.currentIndex];
  const maybePromise = chrome.runtime.sendMessage({
    action: "gmapsQueueProgress",
    active: Boolean(queueState.active),
    currentIndex: queueState.currentIndex || 0,
    total: queueState.items?.length || 0,
    currentLabel: current ? `${current.keyword} · ${current.city}` : "",
  });
  if (maybePromise && typeof maybePromise.catch === "function") {
    maybePromise.catch(() => {});
  }
}

function setBadgeTextSafe(opts) {
  if (typeof chrome === "undefined" || !chrome.action || !chrome.action.setBadgeText) return;
  try {
    const maybePromise = chrome.action.setBadgeText(opts, () => {
      void chrome.runtime?.lastError;
    });
    if (maybePromise && typeof maybePromise.catch === "function") {
      maybePromise.catch(() => {});
    }
  } catch {
    // Ignore errors when tab no longer exists
  }
}

if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onInstalled) {
  chrome.runtime.onInstalled.addListener((details) => {
    chrome.action.setBadgeBackgroundColor({ color: "#6366f1" });
    setBadgeTextSafe({ text: "" });
    if (details.reason === "install") {
      chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
    }
  });
}

if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "fetch_text") {
      if (!isUrlAllowed(request.url)) {
        sendResponse({ success: false, error: "URL not in allowed domains" });
        return;
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      fetchWithSafeRedirects(
        request.url,
        { signal: controller.signal },
        (targetUrl) =>
          isUrlAllowed(targetUrl)
            ? { valid: true, url: targetUrl }
            : { valid: false, error: "Redirect target not in allowed domains" }
      )
        .then((res) => {
          clearTimeout(timeoutId);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return readDecodedResponseText(res);
        })
        .then((text) => sendResponse({ success: true, text }))
        .catch((err) => {
          clearTimeout(timeoutId);
          sendResponse({ success: false, error: err.toString() });
        });
      return true;
    }

    if (request.action === "fetch_text_utf8") {
      const urlCheck = validateExternalCrawlUrl(request.url);
      if (!urlCheck.valid) {
        sendResponse({ success: false, error: urlCheck.error });
        return;
      }

      chrome.permissions.contains({ origins: ["http://*/*", "https://*/*"] }, (hasPerm) => {
        if (!hasPerm) {
          sendResponse({
            success: false,
            error: "Optional host permissions not granted. Enable Deep Email Lookup in settings.",
          });
          return;
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4500);

        fetchWithSafeRedirects(
          urlCheck.url,
          {
            signal: controller.signal,
            headers: {
              Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
              "Accept-Language": "de-DE,de;q=0.9,en;q=0.5",
            },
          },
          validateExternalCrawlUrl
        )
          .then((res) => {
            clearTimeout(timeoutId);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return readDecodedResponseText(res);
          })
          .then((text) => sendResponse({ success: true, text }))
          .catch((err) => {
            clearTimeout(timeoutId);
            sendResponse({ success: false, error: err.toString() });
          });
      });
      return true;
    }

    if (request.action === "inject_export_libs") {
      const targetTabId = sender?.tab?.id;
      if (!targetTabId) {
        sendResponse({ success: false, error: "No sender tab" });
        return;
      }
      chrome.scripting.executeScript(
        {
          target: { tabId: targetTabId },
          files: ["xlsx.mini.min.js", "dist/popup_csv.js"],
        },
        () => {
          sendResponse({
            success: !chrome.runtime.lastError,
            error: chrome.runtime.lastError?.message,
          });
        }
      );
      return true;
    }

    if (request.action === "startGmapsQueue") {
      const items = Array.isArray(request.items) ? request.items : [];
      if (items.length === 0) {
        sendResponse({ success: false, error: "Queue is empty" });
        return;
      }
      const perCityLimit = request.perCityLimit || 50;
      const settings = request.settings || {};
      const queueState = {
        active: true,
        items,
        currentIndex: 0,
        dispatchedIndex: -1,
        perCityLimit,
        settings,
        queueSessionId: `${Date.now().toString(36)}-q`,
        tabId: request.reuseTabId || null,
      };

      const finishStartResponse = (tabId) => {
        queueState.tabId = tabId;
        for (const key of Array.from(dispatchedQueueSteps)) {
          if (key.startsWith(`${tabId}:`)) dispatchedQueueSteps.delete(key);
        }
        chrome.storage.local.set(
          {
            [GMAPS_BATCH_STATE_KEY]: queueState,
            activeTabId: tabId,
          },
          () => {
            broadcastQueueProgress(queueState);
            sendResponse({ success: true, tabId });
          }
        );
      };

      // Persist batch state and clear any prior session BEFORE triggering tab navigation so early onUpdated events don't race.
      chrome.storage.local.remove("gmapsScrapingSession", () => {
        chrome.storage.local.set(
          {
            [GMAPS_BATCH_STATE_KEY]: queueState,
            isScraping: true,
            isPaused: false,
            activeTabId: request.reuseTabId || null,
            activePortal: "Google Maps",
          },
          () => {
            if (request.reuseTabId) {
              for (const key of Array.from(dispatchedQueueSteps)) {
                if (key.startsWith(`${request.reuseTabId}:`)) dispatchedQueueSteps.delete(key);
              }
              chrome.tabs.update(request.reuseTabId, { url: items[0].url, active: true }, (updated) => {
                if (chrome.runtime?.lastError) {
                  chrome.storage.local.set({
                    [GMAPS_BATCH_STATE_KEY]: { ...queueState, active: false },
                    isScraping: false,
                    isPaused: false,
                    activeTabId: null,
                  });
                  sendResponse({ success: false, error: chrome.runtime.lastError.message });
                  return;
                }
                finishStartResponse(updated?.id || request.reuseTabId);
              });
            } else {
              chrome.tabs.create({ url: items[0].url, active: true }, (created) => {
                if (chrome.runtime?.lastError || !created || !created.id) {
                  chrome.storage.local.set({
                    [GMAPS_BATCH_STATE_KEY]: { ...queueState, active: false },
                    isScraping: false,
                    isPaused: false,
                    activeTabId: null,
                  });
                  sendResponse({
                    success: false,
                    error: chrome.runtime?.lastError?.message || "Failed to open search tab",
                  });
                  return;
                }
                finishStartResponse(created.id);
              });
            }
          }
        );
      });
      return true;
    }

    if (request.action === "stopGmapsQueue") {
      chrome.storage.local.get([GMAPS_BATCH_STATE_KEY], (res) => {
        const prev = res[GMAPS_BATCH_STATE_KEY];
        const nextState = { ...(prev || {}), active: false };
        chrome.storage.local.set(
          {
            [GMAPS_BATCH_STATE_KEY]: nextState,
            isScraping: false,
            isPaused: false,
            activeTabId: null,
          },
          () => {
            if (prev && prev.tabId && chrome.tabs && chrome.tabs.sendMessage) {
              chrome.tabs.sendMessage(prev.tabId, { action: "stop" }, () => {
                void chrome.runtime?.lastError;
              });
            }
            setBadgeTextSafe(prev?.tabId ? { text: "", tabId: prev.tabId } : { text: "" });
            broadcastQueueProgress(nextState);
            sendResponse({ success: true });
          }
        );
      });
      return true;
    }

    if (request.action === "getGmapsQueueState") {
      chrome.storage.local.get([GMAPS_BATCH_STATE_KEY], (res) => {
        sendResponse({ state: res[GMAPS_BATCH_STATE_KEY] || null });
      });
      return true;
    }

    const targetTabId = request.tabId || sender?.tab?.id;

    if (request.action === "progress" && request.count !== undefined) {
      const text = request.count > 0 ? String(request.count) : "";
      setBadgeTextSafe(targetTabId ? { text, tabId: targetTabId } : { text });
      return;
    }

    if (request.action === "finished" || request.action === "stopped" || request.action === "error") {
      if (request.count) {
        const badgeOpts = targetTabId
          ? { text: String(request.count), tabId: targetTabId }
          : { text: String(request.count) };
        setBadgeTextSafe(badgeOpts);
        setTimeout(() => {
          setBadgeTextSafe(targetTabId ? { text: "", tabId: targetTabId } : { text: "" });
        }, 5000);
      } else {
        setBadgeTextSafe(targetTabId ? { text: "", tabId: targetTabId } : { text: "" });
      }

      if (chrome.storage && chrome.storage.local) {
        chrome.storage.local.get([GMAPS_BATCH_STATE_KEY], (res) => {
          const queueState = res && res[GMAPS_BATCH_STATE_KEY];
          if (!queueState || !queueState.active || queueState.tabId !== targetTabId) return;

          if (request.action === "stopped" || request.action === "error") {
            const stoppedState = { ...queueState, active: false };
            chrome.storage.local.set({ [GMAPS_BATCH_STATE_KEY]: stoppedState }, () => {
              broadcastQueueProgress(stoppedState);
            });
            return;
          }

          const transition = advanceQueueState(queueState);
          const storagePatch = { [GMAPS_BATCH_STATE_KEY]: transition.nextState };
          if (!transition.done) {
            storagePatch.isScraping = true;
            storagePatch.isPaused = false;
            storagePatch.activeTabId = queueState.tabId;
            storagePatch.activePortal = "Google Maps";
          }
          chrome.storage.local.set(storagePatch, () => {
            broadcastQueueProgress(transition.nextState);
            if (!transition.done && transition.nextItem && chrome.tabs && chrome.tabs.update) {
              setTimeout(() => {
                chrome.tabs.update(queueState.tabId, { url: transition.nextItem.url });
              }, 900);
            }
          });
        });
      }
      return;
    }

    if (request.action === "badgeClear") {
      setBadgeTextSafe(targetTabId ? { text: "", tabId: targetTabId } : { text: "" });
    }
  });
}

if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.onUpdated) {
  chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status !== "complete" || !chrome.storage || !chrome.storage.local) return;
    chrome.storage.local.get([GMAPS_BATCH_STATE_KEY], (res) => {
      const queueState = res && res[GMAPS_BATCH_STATE_KEY];
      if (!queueState || !queueState.active || queueState.tabId !== tabId) return;
      const tabUrl = (tab && tab.url) || "";
      if (tabUrl && !/google\.(com|de)\/maps|maps\.google\.(com|de)|dasoertliche\.de/i.test(tabUrl)) return;

      const idx = queueState.currentIndex || 0;
      const dispatchKey = `${tabId}:${idx}`;
      if ((queueState.dispatchedIndex ?? -1) >= idx || dispatchedQueueSteps.has(dispatchKey)) {
        return;
      }
      dispatchedQueueSteps.add(dispatchKey);

      const currentItem = queueState.items && queueState.items[idx];
      const isLast = idx >= queueState.items.length - 1;
      chrome.storage.local.set(
        { [GMAPS_BATCH_STATE_KEY]: { ...queueState, dispatchedIndex: idx } },
        () => {
          setTimeout(() => {
            sendStartToTabWithRetry(tabId, {
              action: "start",
              limit: queueState.perCityLimit || 50,
              reset: false,
              perRunLimit: true,
              tabId,
              settings: queueState.settings || {},
              silentFinish: !isLast,
              queueKeyword: currentItem ? currentItem.keyword : "",
              queueCity: currentItem ? currentItem.city : "",
              queueSessionId: queueState.queueSessionId || "",
            });
          }, 600);
        }
      );
    });
  });
}

if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.onRemoved) {
  chrome.tabs.onRemoved.addListener((tabId) => {
    if (chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(["activeTabId", "isScraping", GMAPS_BATCH_STATE_KEY], (res) => {
        if (res && res.isScraping && res.activeTabId === tabId) {
          console.log(`[AutoAzubi] Active scraping tab ${tabId} closed. Clearing session lock.`);
          chrome.storage.local.set({ isScraping: false, isPaused: false, activeTabId: null });
          setBadgeTextSafe({ text: "" });
        }
        const q = res && res[GMAPS_BATCH_STATE_KEY];
        if (q && q.active && q.tabId === tabId) {
          chrome.storage.local.set({ [GMAPS_BATCH_STATE_KEY]: { ...q, active: false } });
        }
      });
    }
  });
}

