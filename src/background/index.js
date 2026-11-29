/**
 * index.js — Background Service Worker entry point.
 */
import { isUrlAllowed, validateExternalCrawlUrl, fetchWithSafeRedirects } from "./security.js";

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
          const contentType = res.headers.get("content-type") || "";
          const charsetMatch = contentType.match(/charset=([\w-]+)/i);
          const charset = charsetMatch ? charsetMatch[1] : "utf-8";
          return res.arrayBuffer().then((buffer) => {
            const decoder = new TextDecoder(charset);
            return decoder.decode(buffer);
          });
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
        const timeoutId = setTimeout(() => controller.abort(), 3000);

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
            return res.text();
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

    const targetTabId = request.tabId || sender?.tab?.id;

    if (request.action === "progress" && request.count !== undefined) {
      const text = request.count > 0 ? String(request.count) : "";
      setBadgeTextSafe(targetTabId ? { text, tabId: targetTabId } : { text });
      return;
    }

    if (request.action === "finished" || request.action === "stopped") {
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
      return;
    }

    if (request.action === "badgeClear") {
      setBadgeTextSafe(targetTabId ? { text: "", tabId: targetTabId } : { text: "" });
    }
  });
}

if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.onRemoved) {
  chrome.tabs.onRemoved.addListener((tabId) => {
    if (chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(["activeTabId", "isScraping"], (res) => {
        if (res && res.isScraping && res.activeTabId === tabId) {
          console.log(`[AutoAzubi] Active scraping tab ${tabId} closed. Clearing session lock.`);
          chrome.storage.local.set({ isScraping: false, isPaused: false, activeTabId: null });
          setBadgeTextSafe({ text: "" });
        }
      });
    }
  });
}

