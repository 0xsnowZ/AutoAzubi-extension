(() => {
  // src/background/security.js
  var ALLOWED_DOMAINS = [
    "dasoertliche.de",
    "arbeitsagentur.de",
    "ausbildung.de",
    "aubi-plus.de",
    "azubi.de"
  ];
  function isUrlAllowed(url) {
    try {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol)) return false;
      return ALLOWED_DOMAINS.some((d) => parsed.hostname === d || parsed.hostname.endsWith("." + d));
    } catch {
      return false;
    }
  }
  function isForbiddenIpv4(ip) {
    const parts = ip.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }
  function extractMappedIpv4(host) {
    const prefixes = [
      /^(?:::|(?:0+:){1,5}:?)ffff:/i,
      // IPv4-mapped IPv6 (::ffff:0:0/96)
      /^(?:::|(?:0+:){6}|(?:0+:){1,5}:)/i,
      // IPv4-compatible IPv6 (::/96)
      /^64:ff9b:(?::|(?:0+:){4}|(?:0+:){1,3}:|1:(?:[0-9a-f]{1,4}:)*:)/i
      // NAT64 (64:ff9b::/96 & 64:ff9b:1::/48)
    ];
    for (const prefix of prefixes) {
      const dottedMatch = host.match(new RegExp(prefix.source + "(\\d+\\.\\d+\\.\\d+\\.\\d+)$", "i"));
      if (dottedMatch) return dottedMatch[1];
      const hexMatch = host.match(new RegExp(prefix.source + "([0-9a-f]{1,4}):([0-9a-f]{1,4})$", "i"));
      if (hexMatch) {
        const hi = parseInt(hexMatch[1], 16);
        const lo = parseInt(hexMatch[2], 16);
        return `${hi >> 8 & 255}.${hi & 255}.${lo >> 8 & 255}.${lo & 255}`;
      }
    }
    return null;
  }
  function isForbiddenHost(hostname) {
    if (!hostname) return true;
    const host = hostname.replace(/^\[|\]$/g, "").split("%")[0].toLowerCase().trim();
    if (!host) return true;
    if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
      return true;
    }
    if (/^(?:\d+|0x[0-9a-f]+)$/i.test(host)) return true;
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
      return isForbiddenIpv4(host);
    }
    const mappedIpv4 = extractMappedIpv4(host);
    if (mappedIpv4) {
      return isForbiddenIpv4(mappedIpv4);
    }
    if (host === "::1" || host === "::" || /^(?:0+:){1,7}0*1?$/.test(host)) return true;
    if (host.includes(":") && /^(fc|fd|fe[89ab]|ff)/i.test(host)) return true;
    return false;
  }
  function validateExternalCrawlUrl(rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      if (!["http:", "https:"].includes(parsed.protocol)) {
        return { valid: false, error: "Invalid protocol" };
      }
      if (isForbiddenHost(parsed.hostname)) {
        return { valid: false, error: "Internal or private network URLs are prohibited" };
      }
      return { valid: true, url: parsed.toString() };
    } catch {
      return { valid: false, error: "Invalid URL" };
    }
  }
  async function fetchWithSafeRedirects(startUrl, fetchOptions = {}, validateTargetFn = validateExternalCrawlUrl, maxRedirects = 3) {
    let currentUrl = startUrl;
    for (let redirects = 0; redirects <= maxRedirects; redirects++) {
      const res = await fetch(currentUrl, { ...fetchOptions, redirect: "manual" });
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers && typeof res.headers.get === "function" ? res.headers.get("location") : null;
        if (!location) return res;
        if (redirects >= maxRedirects) {
          throw new Error("Too many redirects");
        }
        const nextUrl = new URL(location, currentUrl).toString();
        const check = validateTargetFn(nextUrl);
        if (!check.valid) {
          throw new Error(check.error || "Redirect target prohibited");
        }
        currentUrl = check.url;
        continue;
      }
      return res;
    }
    throw new Error("Too many redirects");
  }
  function decodeHttpResponseBuffer(buffer, contentType = "") {
    const headerMatch = (contentType || "").match(/charset\s*=\s*["']?([\w\-.:]+)["']?/i);
    let charset = headerMatch ? headerMatch[1].trim() : "";
    if (!charset && buffer) {
      try {
        const headBytes = new Uint8Array(buffer.slice(0, 2048));
        const headText = new TextDecoder("latin1").decode(headBytes);
        const metaMatch = headText.match(/<meta[^>]+charset\s*=\s*["']?\s*([\w\-.:]+)/i) || headText.match(/<\?xml[^>]+encoding\s*=\s*["']([\w\-.:]+)["']/i);
        if (metaMatch && metaMatch[1]) {
          charset = metaMatch[1].trim();
        }
      } catch {
      }
    }
    const candidate = charset || "utf-8";
    try {
      return new TextDecoder(candidate).decode(buffer);
    } catch {
      return new TextDecoder("utf-8").decode(buffer);
    }
  }
  async function readDecodedResponseText(res) {
    if (!res) return "";
    if (typeof res.arrayBuffer === "function") {
      const buffer = await res.arrayBuffer();
      const contentType = res.headers && typeof res.headers.get === "function" ? res.headers.get("content-type") || "" : "";
      return decodeHttpResponseBuffer(buffer, contentType);
    }
    return typeof res.text === "function" ? res.text() : "";
  }

  // src/background/queue.js
  var GMAPS_BATCH_STATE_KEY = "gmapsBatchState";
  function advanceQueueState(state) {
    if (!state || !state.active || !Array.isArray(state.items)) {
      return { done: true, nextState: { ...state || {}, active: false }, nextItem: null };
    }
    const nextIndex = (state.currentIndex || 0) + 1;
    if (nextIndex >= state.items.length) {
      return {
        done: true,
        nextState: { ...state, currentIndex: nextIndex, active: false },
        nextItem: null
      };
    }
    return {
      done: false,
      nextIndex,
      nextItem: state.items[nextIndex],
      nextState: { ...state, currentIndex: nextIndex, dispatchedIndex: state.currentIndex ?? 0, active: true }
    };
  }

  // src/background/index.js
  var dispatchedQueueSteps = /* @__PURE__ */ new Set();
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
      currentLabel: current ? `${current.keyword} · ${current.city}` : ""
    });
    if (maybePromise && typeof maybePromise.catch === "function") {
      maybePromise.catch(() => {
      });
    }
  }
  function setBadgeTextSafe(opts) {
    if (typeof chrome === "undefined" || !chrome.action || !chrome.action.setBadgeText) return;
    try {
      const maybePromise = chrome.action.setBadgeText(opts, () => {
        void chrome.runtime?.lastError;
      });
      if (maybePromise && typeof maybePromise.catch === "function") {
        maybePromise.catch(() => {
        });
      }
    } catch {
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
        const timeoutId = setTimeout(() => controller.abort(), 1e4);
        fetchWithSafeRedirects(
          request.url,
          { signal: controller.signal },
          (targetUrl) => isUrlAllowed(targetUrl) ? { valid: true, url: targetUrl } : { valid: false, error: "Redirect target not in allowed domains" }
        ).then((res) => {
          clearTimeout(timeoutId);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return readDecodedResponseText(res);
        }).then((text) => sendResponse({ success: true, text })).catch((err) => {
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
              error: "Optional host permissions not granted. Enable Deep Email Lookup in settings."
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
                "Accept-Language": "de-DE,de;q=0.9,en;q=0.5"
              }
            },
            validateExternalCrawlUrl
          ).then((res) => {
            clearTimeout(timeoutId);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return readDecodedResponseText(res);
          }).then((text) => sendResponse({ success: true, text })).catch((err) => {
            clearTimeout(timeoutId);
            sendResponse({ success: false, error: err.toString() });
          });
        });
        return true;
      }
      if (request.action === "inject_export_libs") {
        const targetTabId2 = sender?.tab?.id;
        if (!targetTabId2) {
          sendResponse({ success: false, error: "No sender tab" });
          return;
        }
        chrome.scripting.executeScript(
          {
            target: { tabId: targetTabId2 },
            files: ["xlsx.mini.min.js", "dist/popup_csv.js"]
          },
          () => {
            sendResponse({
              success: !chrome.runtime.lastError,
              error: chrome.runtime.lastError?.message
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
          tabId: request.reuseTabId || null
        };
        const finishStartResponse = (tabId) => {
          queueState.tabId = tabId;
          for (const key of Array.from(dispatchedQueueSteps)) {
            if (key.startsWith(`${tabId}:`)) dispatchedQueueSteps.delete(key);
          }
          chrome.storage.local.set(
            {
              [GMAPS_BATCH_STATE_KEY]: queueState,
              activeTabId: tabId
            },
            () => {
              broadcastQueueProgress(queueState);
              sendResponse({ success: true, tabId });
            }
          );
        };
        chrome.storage.local.remove("gmapsScrapingSession", () => {
          chrome.storage.local.set(
            {
              [GMAPS_BATCH_STATE_KEY]: queueState,
              isScraping: true,
              isPaused: false,
              activeTabId: request.reuseTabId || null,
              activePortal: "Google Maps"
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
                      activeTabId: null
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
                      activeTabId: null
                    });
                    sendResponse({
                      success: false,
                      error: chrome.runtime?.lastError?.message || "Failed to open search tab"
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
          const nextState = { ...prev || {}, active: false };
          chrome.storage.local.set(
            {
              [GMAPS_BATCH_STATE_KEY]: nextState,
              isScraping: false,
              isPaused: false,
              activeTabId: null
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
      if (request.action === "progress" && request.count !== void 0) {
        const text = request.count > 0 ? String(request.count) : "";
        setBadgeTextSafe(targetTabId ? { text, tabId: targetTabId } : { text });
        return;
      }
      if (request.action === "finished" || request.action === "stopped" || request.action === "error") {
        if (request.count) {
          const badgeOpts = targetTabId ? { text: String(request.count), tabId: targetTabId } : { text: String(request.count) };
          setBadgeTextSafe(badgeOpts);
          setTimeout(() => {
            setBadgeTextSafe(targetTabId ? { text: "", tabId: targetTabId } : { text: "" });
          }, 5e3);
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
        const tabUrl = tab && tab.url || "";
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
                queueSessionId: queueState.queueSessionId || ""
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
})();
