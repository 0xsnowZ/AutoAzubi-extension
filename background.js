/**
 * Background Service Worker
 * Handles fetch proxy for cross-origin requests
 */

// Open welcome page on first install and initialize badge
if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onInstalled) {
  chrome.runtime.onInstalled.addListener((details) => {
    chrome.action.setBadgeBackgroundColor({ color: "#6366f1" });
    chrome.action.setBadgeText({ text: "" });
    if (details.reason === "install") {
      chrome.tabs.create({ url: "welcome.html" });
    }
  });
}

// Allowed domains for fetch proxy — prevents misuse as an open proxy
const ALLOWED_DOMAINS = [
  "dasoertliche.de",
  "arbeitsagentur.de",
  "ausbildung.de",
  "aubi-plus.de",
  "azubi.de",
];

function isUrlAllowed(url) {
  try {
    const parsed = new URL(url);
    return ALLOWED_DOMAINS.some(
      (d) => parsed.hostname === d || parsed.hostname.endsWith("." + d),
    );
  } catch {
    return false;
  }
}

function isForbiddenHost(hostname) {
  if (!hostname) return true;
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase().trim();
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }
  // Decimal or integer IP notation
  if (/^\d+$/.test(host)) return true;
  // IPv4 Loopback (127.0.0.0/8) or 0.0.0.0/8
  if (/^(127\.|0\.)/.test(host)) return true;
  // IPv4 Private (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 169.254.0.0/16)
  if (/^(10\.|172\.(1[6-9]|2[0-9]|3[01])\.|192\.168\.|169\.254\.)/.test(host)) return true;
  // IPv6 Loopback (::1) and unspecified (::)
  if (host === "::1" || host === "::" || host === "0:0:0:0:0:0:0:1") return true;
  // IPv6 Unique-Local (fc00::/7 -> fc.. or fd..) and Link-Local (fe80::/10 -> fe8.., fe9.., fea.., feb..)
  if (/^(fc|fd|fe[89ab])/i.test(host)) return true;
  return false;
}

// Listen for messages
if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "fetch_text") {
      if (!isUrlAllowed(request.url)) {
        sendResponse({ success: false, error: "URL not in allowed domains" });
        return;
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

      // Auto-detect encoding from Content-Type header, fallback to UTF-8
      fetch(request.url, { signal: controller.signal })
        .then((res) => {
          clearTimeout(timeoutId);
          const contentType = res.headers.get('content-type') || '';
          const charsetMatch = contentType.match(/charset=([\w-]+)/i);
          const charset = charsetMatch ? charsetMatch[1] : 'utf-8';
          return res.arrayBuffer().then((buffer) => {
            const decoder = new TextDecoder(charset);
            return decoder.decode(buffer);
          });
        })
        .then((text) => sendResponse({ success: true, text: text }))
        .catch((err) => {
          clearTimeout(timeoutId);
          sendResponse({ success: false, error: err.toString() });
        });
      return true; // async response
    }

    if (request.action === "fetch_text_utf8") {
      // For crawlWebsiteForEmail, allow external public URLs
      // Validate protocol and reject localhost/private IP targets (SSRF protection)
      try {
        const parsed = new URL(request.url);
        if (!["http:", "https:"].includes(parsed.protocol)) {
          sendResponse({ success: false, error: "Invalid protocol" });
          return;
        }
        if (isForbiddenHost(parsed.hostname)) {
          sendResponse({ success: false, error: "Internal or private network URLs are prohibited" });
          return;
        }
      } catch {
        sendResponse({ success: false, error: "Invalid URL" });
        return;
      }

      // Verify optional host permissions are granted before fetching external sites
      chrome.permissions.contains({ origins: ["http://*/*", "https://*/*"] }, (hasPerm) => {
        if (!hasPerm) {
          sendResponse({ success: false, error: "Optional host permissions not granted. Enable Deep Email Lookup in settings." });
          return;
        }

        // UTF-8 fetch for external websites (Impressum, Kontakt pages, etc.)
        // 3-second timeout to avoid blocking on slow/unresponsive sites
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000);

        fetch(request.url, {
          signal: controller.signal,
          headers: {
            Accept:
              "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "de-DE,de;q=0.9,en;q=0.5",
          },
        })
          .then((res) => {
            clearTimeout(timeoutId);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res.text();
          })
          .then((text) => sendResponse({ success: true, text: text }))
          .catch((err) => {
            clearTimeout(timeoutId);
            sendResponse({ success: false, error: err.toString() });
          });
      });
      return true; // async response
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
          files: ["xlsx.mini.min.js", "popup_csv.js"],
        },
        () => {
          sendResponse({
            success: !chrome.runtime.lastError,
            error: chrome.runtime.lastError?.message,
          });
        }
      );
      return true; // async response
    }

    // ── Extension Icon Badge (Tab-Scoped) ──────────────────────────────────────
    const targetTabId = request.tabId || sender?.tab?.id;

    if (request.action === "progress" && request.count !== undefined) {
      const text = request.count > 0 ? String(request.count) : "";
      chrome.action.setBadgeText(targetTabId ? { text, tabId: targetTabId } : { text });
      return;
    }

    if (request.action === "finished" || request.action === "stopped") {
      // Keep the final count visible for 5 seconds, then clear
      if (request.count) {
        const badgeOpts = targetTabId ? { text: String(request.count), tabId: targetTabId } : { text: String(request.count) };
        chrome.action.setBadgeText(badgeOpts);
        setTimeout(() => {
          chrome.action.setBadgeText(targetTabId ? { text: "", tabId: targetTabId } : { text: "" });
        }, 5000);
      } else {
        chrome.action.setBadgeText(targetTabId ? { text: "", tabId: targetTabId } : { text: "" });
      }
      return;
    }

    if (request.action === "badgeClear") {
      chrome.action.setBadgeText(targetTabId ? { text: "", tabId: targetTabId } : { text: "" });
      return;
    }
  });
}

// Clean up active scraping lock if the active scraping tab is closed
if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.onRemoved) {
  chrome.tabs.onRemoved.addListener((tabId) => {
    if (chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(["activeTabId", "isScraping"], (res) => {
        if (res && res.isScraping && res.activeTabId === tabId) {
          console.log(`[AutoAzubi] Active scraping tab ${tabId} closed. Clearing session lock.`);
          chrome.storage.local.set({ isScraping: false, isPaused: false, activeTabId: null });
          if (chrome.action && chrome.action.setBadgeText) {
            chrome.action.setBadgeText({ text: "" });
          }
        }
      });
    }
  });
}



// Expose for Node unit testing
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    isForbiddenHost,
    isUrlAllowed,
  };
}
