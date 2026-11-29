/**
 * dom.js — Shared HTML parsing, entity decoding, DOM waiting, URL resolution, and sleep helpers.
 */

let _sharedDomParser = null;
let _sharedDomParserCtor = null;
let _sharedDecodeTextarea = null;

/**
 * Parses raw HTML string into a Document using a shared DOMParser instance.
 * @param {string} htmlStr - HTML markup to parse
 * @returns {Document|null} Parsed HTML document
 */
export function parseHtml(htmlStr) {
  if (typeof DOMParser === "undefined") return null;
  if (!_sharedDomParser || _sharedDomParserCtor !== DOMParser) {
    _sharedDomParserCtor = DOMParser;
    _sharedDomParser = new DOMParser();
  }
  return _sharedDomParser.parseFromString(htmlStr || "", "text/html");
}

/**
 * Decodes HTML entities (e.g. &amp;, &#109;, &quot;) using a single reusable element or regex fallback.
 * @param {string} str - String containing HTML entities
 * @returns {string} Decoded plain text
 */
export function decodeHtmlEntities(str) {
  if (!str) return "";
  if (
    _sharedDecodeTextarea === null &&
    typeof document !== "undefined" &&
    typeof document.createElement === "function"
  ) {
    try {
      const el = document.createElement("textarea");
      el.innerHTML = "&amp;";
      _sharedDecodeTextarea = el && el.value === "&" ? el : false;
    } catch {
      _sharedDecodeTextarea = false;
    }
  }
  if (_sharedDecodeTextarea) {
    _sharedDecodeTextarea.innerHTML = str;
    return _sharedDecodeTextarea.value;
  }
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#039;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&auml;/g, "ä")
    .replace(/&ouml;/g, "ö")
    .replace(/&uuml;/g, "ü")
    .replace(/&Auml;/g, "Ä")
    .replace(/&Ouml;/g, "Ö")
    .replace(/&Uuml;/g, "Ü")
    .replace(/&szlig;/g, "ß")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Wait for an element to appear in the DOM using MutationObserver.
 * @param {string|Function} selector - CSS selector or function returning an element
 * @param {number} timeoutMs - Max time to wait before returning null (default: 5000ms)
 * @returns {Promise<Element|null>}
 */
export function waitForElement(selector, timeoutMs = 5000) {
  return new Promise((resolve) => {
    const check =
      typeof selector === "function"
        ? selector
        : () =>
            typeof document !== "undefined" && document.querySelector
              ? document.querySelector(selector)
              : null;

    const existing = check();
    if (existing) return resolve(existing);

    const rootNode =
      (typeof document !== "undefined" && (document.body || document.documentElement || document)) || null;

    if (!rootNode || typeof MutationObserver === "undefined") {
      return resolve(null);
    }

    let timerId = null;
    const observer = new MutationObserver(() => {
      const el = check();
      if (el) {
        if (timerId) clearTimeout(timerId);
        observer.disconnect();
        resolve(el);
      }
    });

    try {
      observer.observe(rootNode, { childList: true, subtree: true });
    } catch {
      return resolve(null);
    }

    timerId = setTimeout(() => {
      observer.disconnect();
      resolve(null);
    }, timeoutMs);
  });
}

/**
 * Resolve a possibly-relative href from DOMParser output against a known base origin.
 * @param {string} rawHref
 * @param {string} baseOrigin
 * @returns {string}
 */
export function resolveHref(rawHref, baseOrigin) {
  if (!rawHref) return "";
  if (rawHref.startsWith("chrome-extension://")) {
    const path = rawHref.replace(/^chrome-extension:\/\/[^/]+/, "");
    return baseOrigin.replace(/\/+$/, "") + path;
  }
  if (rawHref.startsWith("/")) {
    return baseOrigin.replace(/\/+$/, "") + rawHref;
  }
  if (!/^https?:\/\//i.test(rawHref)) {
    return baseOrigin.replace(/\/+$/, "") + "/" + rawHref;
  }
  return rawHref;
}
