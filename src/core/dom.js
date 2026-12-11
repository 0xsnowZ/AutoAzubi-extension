/**
 * dom.js — Shared HTML parsing, entity decoding, DOM waiting, URL resolution, and sleep helpers.
 */

let _sharedDomParser = null;
let _sharedDomParserCtor = null;

const NAMED_HTML_ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  auml: "ä",
  ouml: "ö",
  uuml: "ü",
  Auml: "Ä",
  Ouml: "Ö",
  Uuml: "Ü",
  szlig: "ß",
  eacute: "é",
  egrave: "è",
  ecirc: "ê",
  aacute: "á",
  agrave: "à",
  acirc: "â",
  ccedil: "ç",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  bdquo: "„",
  sbquo: "‚",
  laquo: "«",
  raquo: "»",
  hellip: "…",
  euro: "€",
  copy: "©",
  reg: "®",
  trade: "™",
  bull: "•",
  middot: "·",
  plusmn: "±",
  times: "×",
  divide: "÷",
  commat: "@",
  period: ".",
  sol: "/",
  colon: ":",
  num: "#",
};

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
 * Decodes HTML entities (e.g. &amp;, &#109;, &quot;) safely without DOM innerHTML sinks.
 * @param {string} str - String containing HTML entities
 * @returns {string} Decoded plain text
 */
export function decodeHtmlEntities(str) {
  if (!str) return "";
  return String(str).replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]+);/g, (full, entity) => {
    if (entity[0] === "#") {
      const isHex = entity[1] === "x" || entity[1] === "X";
      const code = parseInt(entity.slice(isHex ? 2 : 1), isHex ? 16 : 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : full;
    }
    return Object.prototype.hasOwnProperty.call(NAMED_HTML_ENTITIES, entity)
      ? NAMED_HTML_ENTITIES[entity]
      : full;
  });
}

/**
 * Builds an SVG icon element cleanly via createElementNS without innerHTML.
 * @param {Object} spec
 * @returns {SVGElement|HTMLElement}
 */
export function createSvgIcon({ width = 16, height = 16, viewBox = "0 0 24 24", strokeWidth = 2, children = [] } = {}) {
  const ns = "http://www.w3.org/2000/svg";
  const makeNode = (tag) =>
    typeof document.createElementNS === "function"
      ? document.createElementNS(ns, tag)
      : document.createElement(tag);

  const svg = makeNode("svg");
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", String(strokeWidth));
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");

  for (const [tag, attrs] of children) {
    const child = makeNode(tag);
    for (const [k, v] of Object.entries(attrs)) {
      child.setAttribute(k, String(v));
    }
    svg.appendChild(child);
  }
  return svg;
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

    let settled = false;
    let timerId = null;
    let pollId = null;
    const cleanup = () => {
      if (timerId) {
        clearTimeout(timerId);
        timerId = null;
      }
      if (pollId) {
        clearInterval(pollId);
        pollId = null;
      }
      observer.disconnect();
    };
    const tryResolve = () => {
      if (settled) return;
      const el = check();
      if (el) {
        settled = true;
        cleanup();
        resolve(el);
      }
    };
    const observer = new MutationObserver(tryResolve);

    try {
      observer.observe(rootNode, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
      });
    } catch {
      cleanup();
      return resolve(null);
    }

    pollId = setInterval(tryResolve, 40);
    timerId = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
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
