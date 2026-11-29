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
    if (!["http:", "https:"].includes(parsed.protocol)) return false;
    return ALLOWED_DOMAINS.some(
      (d) => parsed.hostname === d || parsed.hostname.endsWith("." + d),
    );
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
  // 0.0.0.0/8, 10.0.0.0/8, 127.0.0.0/8
  if (a === 0 || a === 10 || a === 127) return true;
  // CGNAT 100.64.0.0/10
  if (a === 100 && b >= 64 && b <= 127) return true;
  // Link-local 169.254.0.0/16
  if (a === 169 && b === 254) return true;
  // Private RFC 1918 (172.16.0.0/12, 192.168.0.0/16)
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  // Multicast (224.0.0.0/4) & reserved (240.0.0.0/4)
  if (a >= 224) return true;
  return false;
}

function extractMappedIpv4(host) {
  const mappedPrefix = /^(?:::|(?:0+:){1,5}:?)ffff:/i;
  const dottedMatch = host.match(new RegExp(mappedPrefix.source + "(\\d+\\.\\d+\\.\\d+\\.\\d+)$", "i"));
  if (dottedMatch) return dottedMatch[1];
  const hexMatch = host.match(new RegExp(mappedPrefix.source + "([0-9a-f]{1,4}):([0-9a-f]{1,4})$", "i"));
  if (hexMatch) {
    const hi = parseInt(hexMatch[1], 16);
    const lo = parseInt(hexMatch[2], 16);
    return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
  }
  return null;
}

function isForbiddenHost(hostname) {
  if (!hostname) return true;
  const host = hostname.replace(/^\[|\]$/g, "").split("%")[0].toLowerCase().trim();
  if (!host) return true;
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }
  // Decimal or hexadecimal integer IP notation
  if (/^(?:\d+|0x[0-9a-f]+)$/i.test(host)) return true;
  // Dotted IPv4 literal
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    return isForbiddenIpv4(host);
  }
  // IPv4-mapped IPv6 addresses (::ffff:127.0.0.1 or normalized ::ffff:7f00:1)
  const mappedIpv4 = extractMappedIpv4(host);
  if (mappedIpv4) {
    return isForbiddenIpv4(mappedIpv4);
  }
  // IPv6 Loopback (::1) and unspecified (::)
  if (host === "::1" || host === "::" || /^(?:0+:){1,7}0*1?$/.test(host)) return true;
  // IPv6 Unique-Local (fc00::/7), Link-Local (fe80::/10), and Multicast (ff00::/8)
  if (/^(fc|fd|fe[89ab]|ff)/i.test(host)) return true;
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

function setBadgeTextSafe(opts) {
  if (typeof chrome === "undefined" || !chrome.action || !chrome.action.setBadgeText) return;
  try {
    const maybePromise = chrome.action.setBadgeText(opts, () => {
      // Ignore closed-tab errors
      void chrome.runtime?.lastError;
    });
    if (maybePromise && typeof maybePromise.catch === "function") {
      maybePromise.catch(() => {});
    }
  } catch {
    // Ignore errors when tab no longer exists
  }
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
      const urlCheck = validateExternalCrawlUrl(request.url);
      if (!urlCheck.valid) {
        sendResponse({ success: false, error: urlCheck.error });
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

        fetchWithSafeRedirects(
          urlCheck.url,
          {
            signal: controller.signal,
            headers: {
              Accept:
                "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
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
      setBadgeTextSafe(targetTabId ? { text, tabId: targetTabId } : { text });
      return;
    }

    if (request.action === "finished" || request.action === "stopped") {
      // Keep the final count visible for 5 seconds, then clear
      if (request.count) {
        const badgeOpts = targetTabId ? { text: String(request.count), tabId: targetTabId } : { text: String(request.count) };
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
          setBadgeTextSafe({ text: "" });
        }
      });
    }
  });
}



// Expose for Node unit testing
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    isForbiddenHost,
    isForbiddenIpv4,
    isUrlAllowed,
    validateExternalCrawlUrl,
    fetchWithSafeRedirects,
  };
}
