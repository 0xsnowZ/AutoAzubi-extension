(() => {
  // src/core/dom.js
  var _sharedDomParser = null;
  var _sharedDomParserCtor = null;
  var NAMED_HTML_ENTITIES = {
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
    num: "#"
  };
  function parseHtml(htmlStr) {
    if (typeof DOMParser === "undefined") return null;
    if (!_sharedDomParser || _sharedDomParserCtor !== DOMParser) {
      _sharedDomParserCtor = DOMParser;
      _sharedDomParser = new DOMParser();
    }
    return _sharedDomParser.parseFromString(htmlStr || "", "text/html");
  }
  function decodeHtmlEntities(str) {
    if (!str) return "";
    return String(str).replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]+);/g, (full, entity) => {
      if (entity[0] === "#") {
        const isHex = entity[1] === "x" || entity[1] === "X";
        const code = parseInt(entity.slice(isHex ? 2 : 1), isHex ? 16 : 10);
        return Number.isFinite(code) && code >= 0 && code <= 1114111 ? String.fromCodePoint(code) : full;
      }
      return Object.prototype.hasOwnProperty.call(NAMED_HTML_ENTITIES, entity) ? NAMED_HTML_ENTITIES[entity] : full;
    });
  }
  function createSvgIcon({ width = 16, height = 16, viewBox = "0 0 24 24", strokeWidth = 2, children = [] } = {}) {
    const ns = "http://www.w3.org/2000/svg";
    const makeNode = (tag) => typeof document.createElementNS === "function" ? document.createElementNS(ns, tag) : document.createElement(tag);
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
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  function waitForElement(selector, timeoutMs = 5e3) {
    return new Promise((resolve) => {
      const check = typeof selector === "function" ? selector : () => typeof document !== "undefined" && document.querySelector ? document.querySelector(selector) : null;
      const existing = check();
      if (existing) return resolve(existing);
      const rootNode = typeof document !== "undefined" && (document.body || document.documentElement || document) || null;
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
          attributes: true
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

  // src/core/storage.js
  function readRuntimeError(opName) {
    const err = typeof chrome !== "undefined" ? chrome.runtime?.lastError : null;
    if (err) {
      console.warn(`[StorageHelper] ${opName} failed:`, err.message || err);
      return err.message || String(err);
    }
    return null;
  }
  var StorageHelper = {
    get: (keys, defaultValue) => new Promise((resolve) => {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        if (typeof keys === "string") {
          chrome.storage.local.get([keys], (res) => {
            readRuntimeError("get");
            resolve(res && res[keys] !== void 0 ? res[keys] : defaultValue);
          });
        } else {
          chrome.storage.local.get(keys, (res) => {
            readRuntimeError("get");
            resolve(res || {});
          });
        }
      } else {
        resolve(typeof keys === "string" ? defaultValue : {});
      }
    }),
    set: (keyOrObject, value) => new Promise((resolve) => {
      const payload = typeof keyOrObject === "string" ? { [keyOrObject]: value } : keyOrObject;
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set(payload, () => {
          const error = readRuntimeError("set");
          resolve({ ok: !error, ...error ? { error } : {} });
        });
      } else {
        resolve({ ok: true });
      }
    }),
    setMultiple: (obj) => new Promise((resolve) => {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set(obj, () => {
          const error = readRuntimeError("setMultiple");
          resolve({ ok: !error, ...error ? { error } : {} });
        });
      } else {
        resolve({ ok: true });
      }
    }),
    remove: (keys) => new Promise((resolve) => {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.remove(keys, () => {
          const error = readRuntimeError("remove");
          resolve({ ok: !error, ...error ? { error } : {} });
        });
      } else {
        resolve({ ok: true });
      }
    })
  };

  // src/core/messaging.js
  function safeSendMessage(message) {
    try {
      if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
        const maybePromise = chrome.runtime.sendMessage(message);
        if (maybePromise && typeof maybePromise.catch === "function") {
          return maybePromise.catch(() => {
          });
        }
        return maybePromise;
      }
    } catch {
    }
  }
  function playAudioSafely(audio) {
    if (audio && typeof audio.play === "function") {
      return audio.play().catch(() => {
      });
    }
  }
  async function sleepWithThrottle(ms, tabId = null) {
    if (ms >= 200) {
      safeSendMessage({
        action: "progress",
        status: "throttling",
        delay: ms,
        ...tabId ? { tabId } : {}
      });
    }
    return sleep(ms);
  }
  function createScraperMessageHandler(getState, callbacks) {
    return (request, sender, sendResponse) => {
      if (request.settings) {
        if (callbacks.onSettings) callbacks.onSettings(request.settings);
        if (!request.action) {
          sendResponse({ status: "settings_applied" });
          return true;
        }
      }
      const action = request.action;
      if (!action) return;
      if (callbacks[action]) {
        callbacks[action](request, sendResponse);
        return true;
      }
      switch (action) {
        case "pause":
          if (callbacks.onPause) callbacks.onPause();
          sendResponse({ status: "paused" });
          return true;
        case "resume":
          if (callbacks.onResume) callbacks.onResume();
          sendResponse({ status: "resumed" });
          return true;
        case "stop":
          if (callbacks.onStop) callbacks.onStop();
          sendResponse({ status: "stopped" });
          return true;
        case "updateLimit":
          if (callbacks.onUpdateLimit) callbacks.onUpdateLimit(request.limit);
          sendResponse({ status: "updated" });
          return true;
        case "getInitialInfo":
          chrome.storage.local.get(["scrapedData"], (res) => {
            const state = getState();
            sendResponse({
              isScraping: state.isScraping,
              isPaused: state.isPaused,
              scrapedCount: res.scrapedData ? res.scrapedData.length : 0
            });
          });
          return true;
        case "getData":
          chrome.storage.local.get(["scrapedData"], (res) => {
            sendResponse({ data: res.scrapedData || [] });
          });
          return true;
        default:
          return false;
      }
    };
  }
  async function triggerAutoExport(data, settings) {
    if (!settings || !settings.autoExport || !data || data.length === 0) {
      return false;
    }
    try {
      if (typeof window !== "undefined" && typeof window.downloadExcel === "function") {
        window.downloadExcel(data);
        return true;
      }
      if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
        const resp = await chrome.runtime.sendMessage({ action: "inject_export_libs" });
        if (resp && resp.success && typeof window !== "undefined" && typeof window.downloadExcel === "function") {
          window.downloadExcel(data);
          return true;
        }
      }
    } catch (err) {
      console.error("[AutoAzubi] Auto-export error:", err);
    }
    return false;
  }

  // src/core/cache.js
  var DEFAULT_MAX_ENTRIES = 500;
  var DEFAULT_POSITIVE_TTL_MS = 7 * 24 * 60 * 60 * 1e3;
  var DEFAULT_NEGATIVE_TTL_MS = 24 * 60 * 60 * 1e3;
  var PersistentLRUCache = class {
    constructor({
      storageKey,
      maxEntries = DEFAULT_MAX_ENTRIES,
      positiveTtlMs = DEFAULT_POSITIVE_TTL_MS,
      negativeTtlMs = DEFAULT_NEGATIVE_TTL_MS
    }) {
      this.storageKey = storageKey;
      this.maxEntries = maxEntries;
      this.positiveTtlMs = positiveTtlMs;
      this.negativeTtlMs = negativeTtlMs;
      this._entries = /* @__PURE__ */ new Map();
      this._hydrated = false;
      this._hydratePromise = null;
      this._writePromise = Promise.resolve();
      this._clearGeneration = 0;
    }
    get size() {
      return this._entries.size;
    }
    _isExpired(entry, now = Date.now()) {
      return Boolean(entry && typeof entry.expiresAt === "number" && entry.expiresAt <= now);
    }
    _evictOverflow() {
      while (this._entries.size > this.maxEntries) {
        const oldestKey = this._entries.keys().next().value;
        if (oldestKey === void 0) break;
        this._entries.delete(oldestKey);
      }
    }
    async hydrate() {
      if (this._hydrated) return;
      if (this._hydratePromise) return this._hydratePromise;
      const genAtStart = this._clearGeneration;
      this._hydratePromise = (async () => {
        try {
          const stored = await StorageHelper.get(this.storageKey, null);
          if (this._clearGeneration !== genAtStart) return;
          if (Array.isArray(stored)) {
            const now = Date.now();
            for (const item of stored) {
              if (!Array.isArray(item) || item.length < 2) continue;
              const [key, entry] = item;
              if (!this._isExpired(entry, now) && !this._entries.has(key)) {
                this._entries.set(key, entry);
              }
            }
            this._evictOverflow();
          }
        } catch {
        } finally {
          this._hydrated = true;
          this._hydratePromise = null;
        }
      })();
      return this._hydratePromise;
    }
    has(key) {
      const entry = this._entries.get(key);
      if (!entry) return false;
      if (this._isExpired(entry)) {
        this._entries.delete(key);
        return false;
      }
      return true;
    }
    get(key) {
      const entry = this._entries.get(key);
      if (!entry) return void 0;
      if (this._isExpired(entry)) {
        this._entries.delete(key);
        return void 0;
      }
      this._entries.delete(key);
      this._entries.set(key, entry);
      return entry.value;
    }
    set(key, value) {
      const ttl = value ? this.positiveTtlMs : this.negativeTtlMs;
      const entry = {
        value,
        expiresAt: Date.now() + ttl
      };
      if (this._entries.has(key)) {
        this._entries.delete(key);
      }
      this._entries.set(key, entry);
      this._evictOverflow();
      return this;
    }
    async getAsync(key) {
      await this.hydrate();
      return this.get(key);
    }
    async setAsync(key, value) {
      await this.hydrate();
      this.set(key, value);
      return this.flush();
    }
    async flush() {
      const snapshot = Array.from(this._entries.entries());
      this._writePromise = this._writePromise.catch(() => {
      }).then(() => StorageHelper.set(this.storageKey, snapshot));
      return this._writePromise;
    }
    clear() {
      this._clearGeneration++;
      this._entries.clear();
      this._hydrated = false;
      this._hydratePromise = null;
    }
    async clearAll() {
      this.clear();
      this._hydrated = true;
      await StorageHelper.remove(this.storageKey);
    }
  };

  // src/core/email.js
  var EMAIL_VALIDATION_REGEX = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9]+(?:[.\-][a-zA-Z0-9]+)*\.[a-zA-Z]{2,}$/;
  function isValidEmail(email) {
    return Boolean(email && EMAIL_VALIDATION_REGEX.test(email));
  }
  var EMAIL_SCORE_TIERS = {
    AUSBILDUNG: 400,
    HR_CAREERS: 300,
    SPECIFIC: 200,
    GENERIC: 100,
    ADMIN_LEGAL: 25
  };
  function scoreEmailPriority(email) {
    if (!email) return 0;
    const local = String(email).trim().toLowerCase().split("@")[0] || "";
    if (/(?:^|[._\-])(ausbildung|azubi|berufsausbildung|lehre|duales[._\-]?studium|nachwuchs)/i.test(local)) {
      return EMAIL_SCORE_TIERS.AUSBILDUNG;
    }
    if (/(?:^|[._\-])(bewerbung|bewerbungen|karriere|career|careers|jobs|job|recruiting|recruitment|personal|personalabteilung|hr|talent|praktikum|human[._\-]?resources)/i.test(
      local
    )) {
      return EMAIL_SCORE_TIERS.HR_CAREERS;
    }
    if (/^(?:datenschutz|privacy|dsb|gdpr|impressum|imprint|legal|recht|webmaster|admin|hostmaster|postmaster|abuse|billing|buchhaltung|rechnung)$/i.test(local)) {
      return EMAIL_SCORE_TIERS.ADMIN_LEGAL;
    }
    if (/^(?:info|kontakt|contact|hello|hallo|hi|mail|office|empfang|post|general|anfrage|service|willkommen)$/i.test(local)) {
      return EMAIL_SCORE_TIERS.GENERIC;
    }
    return EMAIL_SCORE_TIERS.SPECIFIC;
  }
  function selectBestEmail(candidates) {
    let bestEmail = "";
    let bestScore = -1;
    for (const item of candidates || []) {
      const email = typeof item === "string" ? item : item?.email || "";
      const bonus = typeof item === "string" ? 0 : item?.bonus || 0;
      const normalized = email.trim().toLowerCase();
      if (!normalized || !isValidEmail(normalized)) continue;
      const totalScore = scoreEmailPriority(normalized) + bonus;
      if (totalScore > bestScore) {
        bestScore = totalScore;
        bestEmail = normalized;
      }
    }
    return bestEmail;
  }
  var PORTAL_NOISE_DOMAINS = [
    "arbeitsagentur.de",
    "ausbildung.de",
    "aubi-plus.de",
    "azubi.de",
    "dasoertliche.de",
    "meinpraktikum.de"
  ];
  function normalizeAndFilterCandidate(rawCandidate, currentHost = "") {
    if (!rawCandidate) return "";
    let email = rawCandidate.trim();
    if (/%[0-9a-f]{2}/i.test(email)) {
      try {
        email = decodeURIComponent(email);
      } catch {
      }
    }
    if (/&#x?[0-9a-f]+;|&\w+;/i.test(email)) {
      email = decodeHtmlEntities(email).trim();
    }
    email = email.replace(/&commat;|&#64;|&#x40;/gi, "@").trim().toLowerCase();
    if (!isValidEmail(email)) return "";
    if (/\.(png|jpg|jpeg|gif|svg|css|js|woff|ttf|webp|ico)$/i.test(email)) return "";
    if (/^(?:noreply|no-reply|mailer-daemon)@/i.test(email)) return "";
    const domain = email.split("@")[1] || "";
    if (/(?:example\.(?:com|org|net|de)|sentry\.io|wixpress\.com|schema\.org)$/i.test(domain)) return "";
    if (PORTAL_NOISE_DOMAINS.some((d) => domain === d || domain.endsWith("." + d))) return "";
    const cleanHost = (currentHost || "").replace(/^www\./i, "").toLowerCase();
    if (cleanHost && (domain === cleanHost || domain.endsWith("." + cleanHost))) return "";
    return email;
  }
  function cleanObfuscatedDataAttr(raw) {
    return raw.trim().replace(/###/g, "").replace(/\s*(?:\((?:at|ät)\)|\[(?:at|ät)\])\s*/gi, "@").replace(/(?:^|\s+)at(?:\s+|$)/gi, "@").replace(/\s*(?:\(dot\)|\[dot\])\s*/gi, ".").replace(/(?:^|\s+)dot(?:\s+|$)/gi, ".");
  }
  function decodeCloudflareEmail(hex) {
    if (!hex || hex.length < 4 || !/^[0-9a-f]+$/i.test(hex)) return "";
    const key = parseInt(hex.slice(0, 2), 16);
    let decoded = "";
    for (let i = 2; i < hex.length; i += 2) {
      decoded += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key);
    }
    return decoded;
  }
  function extractEmailFromHtml(rawHtml, currentHost = "") {
    if (!rawHtml) return "";
    const candidates = [];
    const pushCandidate = (raw, bonus = 0) => {
      const clean = normalizeAndFilterCandidate(raw, currentHost);
      if (clean) candidates.push({ email: clean, bonus });
    };
    for (const m of rawHtml.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      const jsonText = m[1] || "";
      for (const em of jsonText.matchAll(/"email"\s*:\s*"([^"]+)"/gi)) {
        pushCandidate(em[1].replace(/^mailto:/i, ""), 12);
      }
    }
    for (const m of rawHtml.matchAll(/data-cfemail=["']([0-9a-f]+)["']/gi)) {
      pushCandidate(decodeCloudflareEmail(m[1]), 12);
    }
    const mailClassMatches = [
      ...rawHtml.matchAll(/class="mail"[^>]*href="mailto:([^"?\s]+)"/gi),
      ...rawHtml.matchAll(/href="mailto:([^"?\s]+)"[^>]*class="mail"/gi),
      ...rawHtml.matchAll(/class="mail"[^>]*title="([^"]+@[^"]+)"/gi),
      ...rawHtml.matchAll(/title="([^"]+@[^"]+)"[^>]*class="mail"/gi)
    ];
    for (const m of mailClassMatches) pushCandidate(m[1], 15);
    for (const m of rawHtml.matchAll(/href=["']?mailto:([^"'?\s>]+)/gi)) {
      pushCandidate(m[1], 10);
    }
    for (const m of rawHtml.matchAll(/data-(?:email|mail)="([^"]+)"/gi)) {
      pushCandidate(cleanObfuscatedDataAttr(m[1]), 10);
    }
    for (const m of rawHtml.matchAll(/onclick="[^"]*mailto:([^"'\s?]+)/gi)) {
      pushCandidate(m[1], 10);
    }
    for (const m of rawHtml.matchAll(/href="&#109;&#97;&#105;&#108;&#116;&#111;&#58;([^"]+)"/gi)) {
      pushCandidate(decodeHtmlEntities(m[1]), 10);
    }
    for (const m of rawHtml.matchAll(/[\w.\-]+\s*\[(?:at|AT|ät|ÄT)\]\s*[\w.\-]+(?:\s*\[(?:dot|DOT)\]\s*[\w.\-]+)+/g)) {
      pushCandidate(
        m[0].replace(/\s*\[(?:at|AT|ät|ÄT)\]\s*/g, "@").replace(/\s*\[(?:dot|DOT)\]\s*/g, "."),
        5
      );
    }
    for (const m of rawHtml.matchAll(/[\w.\-]+\s*\((?:at|ät)\)\s*[\w.\-]+(?:\s*\(dot\)\s*[\w.\-]+)+/gi)) {
      pushCandidate(
        m[0].replace(/\s*\((?:at|ät)\)\s*/gi, "@").replace(/\s*\(dot\)\s*/gi, "."),
        5
      );
    }
    const visibleText = rawHtml.replace(/<!--[\s\S]*?-->/g, " ").replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ").replace(/&commat;|&#0*64;|&#x0*40;/gi, "@").replace(/&period;|&#0*46;|&#x0*2e;/gi, ".");
    const textMatches = visibleText.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9]+(?:[.\-][a-zA-Z0-9]+)*\.[a-zA-Z]{2,}/g) || [];
    for (const m of textMatches) {
      pushCandidate(m, 0);
    }
    return selectBestEmail(candidates);
  }

  // src/core/crawler.js
  var crawledDomains = new PersistentLRUCache({
    storageKey: "deepEmailDomainCache",
    maxEntries: 500,
    positiveTtlMs: 7 * 24 * 60 * 60 * 1e3,
    negativeTtlMs: 24 * 60 * 60 * 1e3
  });
  var inflightDomainCrawls = /* @__PURE__ */ new Map();
  async function crawlWebsiteForEmail(websiteUrl, signal = null, candidatesOut = null, metaOut = null) {
    if (!websiteUrl) return "";
    if (signal && signal.aborted) return "";
    const discoveredCandidates = Array.isArray(candidatesOut) ? candidatesOut : [];
    const markCleanFetch = (resp) => {
      if (metaOut && resp && resp.success) {
        metaOut.hadCleanFetch = true;
      }
    };
    const considerEmail = (email, sourceUrl) => {
      if (!email) return false;
      discoveredCandidates.push(email);
      if (scoreEmailPriority(email) >= EMAIL_SCORE_TIERS.HR_CAREERS) {
        console.log(`[DeepLookup] Found priority HR/Ausbildung email on ${sourceUrl}: ${email}`);
        return true;
      }
      console.log(`[DeepLookup] Found candidate email on ${sourceUrl}: ${email}`);
      return false;
    };
    try {
      let rawUrl = websiteUrl.trim();
      if (!/^https?:\/\//i.test(rawUrl)) {
        rawUrl = "https://" + rawUrl.replace(/^\/\//, "");
      }
      const parsedBase = new URL(rawUrl);
      const origin = parsedBase.origin;
      const baseUrl = rawUrl.replace(/\/+$/, "");
      const homeUrl = baseUrl.endsWith("/") ? baseUrl : baseUrl + "/";
      if (signal && signal.aborted) return "";
      const homeResp = await chrome.runtime.sendMessage({
        action: "fetch_text_utf8",
        url: homeUrl
      });
      markCleanFetch(homeResp);
      if (homeResp && homeResp.success && homeResp.text) {
        const homeEmail = extractEmailFromHtml(homeResp.text);
        if (considerEmail(homeEmail, homeUrl)) {
          return homeEmail;
        }
      }
      if (signal && signal.aborted) return selectBestEmail(discoveredCandidates);
      const contactCandidates = [];
      const pageHtml = homeResp && homeResp.success && homeResp.text ? homeResp.text : "";
      if (pageHtml) {
        try {
          const doc = parseHtml(pageHtml);
          const links = Array.from(doc.querySelectorAll("a"));
          const careerLinks = [];
          const impressumLinks = [];
          const kontaktLinks = [];
          for (const a of links) {
            const text = (a.textContent || "").toLowerCase().trim();
            const href = (a.getAttribute("href") || "").trim();
            if (!href || /^(javascript:|mailto:|tel:|#)/i.test(href)) continue;
            const lowerHref = href.toLowerCase();
            const isCareer = text.includes("ausbildung") || text.includes("karriere") || text.includes("bewerbung") || lowerHref.includes("ausbildung") || lowerHref.includes("karriere") || lowerHref.includes("career") || lowerHref.includes("jobs");
            const isImpressum = text.includes("impressum") || lowerHref.includes("impressum") || lowerHref.includes("imprint");
            const isKontakt = text.includes("kontakt") || lowerHref.includes("kontakt") || lowerHref.includes("contact");
            if (isCareer) {
              careerLinks.push(href);
            } else if (isImpressum) {
              impressumLinks.push(href);
            } else if (isKontakt) {
              kontaktLinks.push(href);
            }
          }
          for (const dHref of [...careerLinks, ...impressumLinks, ...kontaktLinks]) {
            try {
              const resolved = new URL(dHref, homeUrl).href;
              if (["http:", "https:"].includes(new URL(resolved).protocol)) {
                contactCandidates.push(resolved);
              }
            } catch {
            }
          }
        } catch {
        }
      }
      const uniqueContactUrls = [...new Set(contactCandidates)].filter((u) => u !== homeUrl && u !== origin + "/");
      for (const contactUrl of uniqueContactUrls.slice(0, 3)) {
        if (signal && signal.aborted) return selectBestEmail(discoveredCandidates);
        console.log(`[DeepLookup] Trying dynamic contact page: ${contactUrl}`);
        const resp = await chrome.runtime.sendMessage({
          action: "fetch_text_utf8",
          url: contactUrl
        });
        markCleanFetch(resp);
        if (resp && resp.success && resp.text) {
          const email = extractEmailFromHtml(resp.text);
          if (considerEmail(email, contactUrl)) {
            return email;
          }
        }
      }
      if (origin + "/" !== homeUrl) {
        if (signal && signal.aborted) return selectBestEmail(discoveredCandidates);
        const originResp = await chrome.runtime.sendMessage({
          action: "fetch_text_utf8",
          url: origin + "/"
        });
        markCleanFetch(originResp);
        if (originResp && originResp.success && originResp.text) {
          const originEmail = extractEmailFromHtml(originResp.text);
          if (considerEmail(originEmail, origin + "/")) {
            return originEmail;
          }
        }
      }
      const standardPaths = discoveredCandidates.length > 0 ? ["/karriere", "/ausbildung", "/impressum", "/kontakt"] : ["/impressum", "/kontakt", "/karriere", "/ausbildung", "/imprint", "/de/impressum"];
      const fallbackCandidates = [];
      for (const p of standardPaths) {
        fallbackCandidates.push(new URL(p, origin).href);
        if (baseUrl !== origin) {
          try {
            fallbackCandidates.push(new URL(p, baseUrl + "/").href);
          } catch {
          }
        }
      }
      const remainingFallbacks = [...new Set(fallbackCandidates)].filter(
        (u) => u !== homeUrl && u !== origin + "/" && !uniqueContactUrls.includes(u)
      );
      const maxFallbacks = discoveredCandidates.length > 0 ? 1 : 2;
      for (const contactUrl of remainingFallbacks.slice(0, maxFallbacks)) {
        if (signal && signal.aborted) return selectBestEmail(discoveredCandidates);
        console.log(`[DeepLookup] Trying standard fallback page: ${contactUrl}`);
        const resp = await chrome.runtime.sendMessage({
          action: "fetch_text_utf8",
          url: contactUrl
        });
        markCleanFetch(resp);
        if (resp && resp.success && resp.text) {
          const email = extractEmailFromHtml(resp.text);
          if (considerEmail(email, contactUrl)) {
            return email;
          }
        }
      }
    } catch (e) {
      console.error("[DeepLookup] Error crawling website for email:", e);
    }
    return selectBestEmail(discoveredCandidates);
  }
  async function crawlWebsiteForEmailWithTimeout(websiteUrl, timeoutMs = 5e3) {
    if (!websiteUrl) return "";
    try {
      let normalized = websiteUrl.trim();
      if (!/^https?:\/\//i.test(normalized)) {
        normalized = "https://" + normalized.replace(/^\/\//, "");
      }
      const domain = new URL(normalized).hostname.toLowerCase().replace(/^www\./, "");
      if (!domain) return "";
      const cached = await crawledDomains.getAsync(domain);
      if (cached !== void 0) {
        return cached;
      }
      if (inflightDomainCrawls.has(domain)) {
        return inflightDomainCrawls.get(domain);
      }
      const crawlPromise = (async () => {
        const controller = new AbortController();
        const discoveredCandidates = [];
        const crawlMeta = { hadCleanFetch: false };
        let timedOut = false;
        let timeoutId;
        const timeoutPromise = new Promise((resolve) => {
          timeoutId = setTimeout(() => {
            timedOut = true;
            controller.abort();
            resolve(selectBestEmail(discoveredCandidates));
          }, timeoutMs);
        });
        try {
          const email = await Promise.race([
            crawlWebsiteForEmail(normalized, controller.signal, discoveredCandidates, crawlMeta),
            timeoutPromise
          ]);
          clearTimeout(timeoutId);
          const finalEmail = email || selectBestEmail(discoveredCandidates);
          if (finalEmail || !timedOut && crawlMeta.hadCleanFetch) {
            await crawledDomains.setAsync(domain, finalEmail || "");
          }
          return finalEmail || "";
        } catch {
          clearTimeout(timeoutId);
          return selectBestEmail(discoveredCandidates);
        } finally {
          inflightDomainCrawls.delete(domain);
        }
      })();
      inflightDomainCrawls.set(domain, crawlPromise);
      return crawlPromise;
    } catch {
      return "";
    }
  }

  // src/core/base_scraper.js
  var BaseScraper = class _BaseScraper {
    constructor(options = {}) {
      this.portalSource = options.portalSource || "Unknown";
      this.sessionKey = options.sessionKey || `${this.portalSource.toLowerCase().replace(/[^a-z]/g, "")}ScrapingSession`;
      this.isScraping = false;
      this.isPaused = false;
      this._isScrapingLoopActive = false;
      this.scrapedData = [];
      this._seenEmails = /* @__PURE__ */ new Set();
      this.portalCount = 0;
      this.runCount = 0;
      this.runLimit = null;
      this.targetLimit = 50;
      this.processedHits = 0;
      this.session = null;
      this.sessionId = options.sessionId || null;
      this.tabId = options.tabId || null;
      this._sawAnyCandidate = false;
      this._lastPageDoc = null;
      this._storageListenerAttached = false;
      this._silentFinish = false;
      this._lastSyncNonce = null;
      this.finishedSound = typeof Audio !== "undefined" && typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getURL ? new Audio(chrome.runtime.getURL("finished.mp3")) : null;
      this.settings = {
        notifyCaptcha: false,
        notifyFinish: true,
        autoExport: false,
        deepEmailLookup: false
      };
    }
    async init() {
      const keys = [
        "scrapedData",
        this.sessionKey,
        "notifyCaptcha",
        "notifyFinish",
        "autoExport",
        "deepEmailLookup"
      ];
      const result = await StorageHelper.get(keys);
      if (result.scrapedData) {
        this.scrapedData = result.scrapedData;
        this.portalCount = this.scrapedData.filter((d) => d.source === this.portalSource).length;
        this._seenEmails = new Set(
          this.scrapedData.filter((d) => d && d.email).map((d) => String(d.email).trim().toLowerCase())
        );
      }
      if (result.notifyCaptcha !== void 0) this.settings.notifyCaptcha = result.notifyCaptcha === true;
      if (result.notifyFinish !== void 0) this.settings.notifyFinish = result.notifyFinish !== false;
      if (result.autoExport !== void 0) this.settings.autoExport = result.autoExport === true;
      if (result.deepEmailLookup !== void 0) this.settings.deepEmailLookup = result.deepEmailLookup === true;
      this.attachMessageListener();
      this.attachStorageSyncListener();
      const session = result[this.sessionKey];
      if (session) {
        this.session = session;
        await this.onSessionRecovered(session);
      }
      return this;
    }
    async onSessionRecovered(session) {
      this.targetLimit = session.targetLimit || session.limit || 50;
      this.processedHits = session.processedHits || 0;
      this.runCount = session.runCount || 0;
      this.runLimit = session.runLimit ?? null;
      this.isScraping = session.isScraping || false;
      this.isPaused = session.isPaused || false;
      if (session.sessionId) {
        this.sessionId = session.sessionId;
      }
      this._startOpts = {
        ...this._startOpts || {},
        perRunLimit: Boolean(session.perRunLimit),
        queueSessionId: session.queueSessionId || this._startOpts?.queueSessionId || ""
      };
      if (this.isScraping && !this.isPaused) {
        console.log(`[${this.portalSource}] Auto-resuming session: ${this.portalCount}/${this.targetLimit} leads.`);
        this.start(this.targetLimit, false, null, { ...this._startOpts, _isResuming: true });
      }
    }
    async start(limit = 50, reset = false, tabId = null, startOpts = {}) {
      if (tabId !== null && tabId !== void 0) {
        this.tabId = tabId;
      }
      const isResuming = Boolean(startOpts._isResuming);
      this._silentFinish = Boolean(startOpts.silentFinish);
      this._startOpts = startOpts;
      if (startOpts.queueSessionId) {
        this.sessionId = startOpts.queueSessionId;
      } else if (reset || !this.sessionId || !isResuming) {
        this.sessionId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      }
      if (this._isScrapingLoopActive) {
        if (startOpts.perRunLimit) {
          const nextRunLimit = limit || 50;
          this.runLimit = nextRunLimit;
          this.targetLimit = this.portalCount - this.runCount + nextRunLimit;
        } else {
          this.runLimit = null;
          this.targetLimit = limit || 50;
        }
        this.isPaused = false;
        return;
      }
      this._isScrapingLoopActive = true;
      this.isScraping = true;
      this.isPaused = false;
      this.targetLimit = limit || 50;
      if (!isResuming) {
        this.runCount = 0;
        this.runLimit = startOpts.perRunLimit ? limit || 50 : null;
      }
      this.startTime = Date.now();
      await StorageHelper.setMultiple({
        isScraping: true,
        isPaused: false,
        activeTabId: this.tabId,
        scrapeStartTime: this.startTime,
        activePortal: this.portalSource
      });
      if (reset) {
        this.scrapedData = [];
        this._seenEmails.clear();
        this.portalCount = 0;
        this.runCount = 0;
        this.processedHits = 0;
        this._sawAnyCandidate = false;
        this._lastPageDoc = null;
        await this.clearSession();
        await StorageHelper.set("scrapedData", []);
      } else {
        const fresh = await StorageHelper.get(["scrapedData"]);
        if (fresh.scrapedData) {
          this.scrapedData = fresh.scrapedData;
        }
        this._seenEmails = new Set(
          this.scrapedData.filter((d) => d && d.email).map((d) => String(d.email).trim().toLowerCase())
        );
        this.portalCount = this.scrapedData.filter((d) => d.source === this.portalSource).length;
        this._sawAnyCandidate = this.portalCount > 0;
        if (!isResuming && startOpts.perRunLimit) {
          this.runLimit = limit || 50;
          this.targetLimit = this.portalCount + this.runLimit;
        }
        await StorageHelper.setMultiple({
          lastDisplayCount: startOpts.perRunLimit ? this.runCount : this.portalCount
        });
      }
      this._isScrapingLoopActive = true;
      try {
        await this.scrape();
      } catch (err) {
        console.error(`[${this.portalSource}] Scraping error:`, err);
        this.stop();
        safeSendMessage({ action: "error", tabId: this.tabId, message: String(err) });
      } finally {
        this._isScrapingLoopActive = false;
      }
    }
    async scrape() {
      throw new Error("scrape() must be implemented by subclass");
    }
    pause() {
      this.isPaused = true;
      StorageHelper.setMultiple({ isPaused: true });
      return this.saveSession();
    }
    resume() {
      this.isPaused = false;
      StorageHelper.setMultiple({ isPaused: false });
      this.saveSession();
      if (this.isScraping && !this._isScrapingLoopActive) {
        this.start(this.targetLimit, false, null, { ...this._startOpts || {}, _isResuming: true });
      }
    }
    stop() {
      this.isScraping = false;
      this.isPaused = false;
      const notice = typeof document !== "undefined" ? document.getElementById("scraper-notice") : null;
      if (notice) notice.remove();
      this.clearSession();
      const persistPromise = StorageHelper.setMultiple({
        scrapedData: this.scrapedData,
        isScraping: false,
        isPaused: false,
        activeTabId: null
      });
      safeSendMessage({ action: "stopped", tabId: this.tabId, portal: this.portalSource });
      return persistPromise;
    }
    reset() {
      this.isScraping = false;
      this.isPaused = false;
      this.scrapedData = [];
      this._seenEmails.clear();
      this.portalCount = 0;
      this.runCount = 0;
      this.runLimit = null;
      this.processedHits = 0;
      this.sessionId = null;
      const notice = typeof document !== "undefined" ? document.getElementById("scraper-notice") : null;
      if (notice) notice.remove();
      this.clearSession();
      return StorageHelper.setMultiple({ scrapedData: [], isScraping: false, isPaused: false, activeTabId: null });
    }
    canContinue() {
      return this.isScraping && this.portalCount < this.targetLimit;
    }
    async waitIfPaused(sleepMs = 300) {
      while (this.isPaused) {
        await sleep(sleepMs);
        if (!this.isScraping) return false;
      }
      return this.isScraping;
    }
    async saveSession(extra = {}, includeData = true) {
      const payload = {
        lastDisplayCount: this._startOpts?.perRunLimit ? this.runCount : this.portalCount,
        activePortal: this.portalSource,
        [this.sessionKey]: {
          targetLimit: this.targetLimit,
          processedHits: this.processedHits,
          runCount: this.runCount,
          runLimit: this.runLimit,
          perRunLimit: Boolean(this._startOpts?.perRunLimit),
          queueSessionId: this._startOpts?.queueSessionId || "",
          isScraping: this.isScraping,
          isPaused: this.isPaused,
          sessionId: this.sessionId,
          ...extra
        }
      };
      if (includeData) {
        payload.scrapedData = this.scrapedData;
      }
      return StorageHelper.setMultiple(payload);
    }
    async clearSession() {
      return StorageHelper.remove(this.sessionKey);
    }
    async loadSession() {
      const res = await StorageHelper.get([this.sessionKey]);
      return res[this.sessionKey] || null;
    }
    addLead(lead, persist = true) {
      if (!lead || !lead.email) return false;
      const normalized = String(lead.email).trim().toLowerCase();
      if (this._seenEmails.has(normalized)) return false;
      if (this.portalCount >= this.targetLimit) return false;
      this._seenEmails.add(normalized);
      const record = {
        ...lead,
        jobTitle: lead.jobTitle || "",
        sessionId: lead.sessionId || this.sessionId || null,
        source: this.portalSource,
        extractedAt: lead.extractedAt || (/* @__PURE__ */ new Date()).toISOString()
      };
      this.scrapedData.push(record);
      this.portalCount++;
      this.runCount++;
      if (persist) {
        StorageHelper.setMultiple({
          scrapedData: this.scrapedData,
          lastDisplayCount: this._startOpts?.perRunLimit ? this.runCount : this.portalCount,
          activePortal: this.portalSource
        });
      }
      safeSendMessage({
        action: "progress",
        tabId: this.tabId,
        portal: this.portalSource,
        count: this.scrapedData.length,
        portalCount: this.portalCount,
        runCount: this.runCount,
        runLimit: this.runLimit,
        currentTitle: lead.company ? `✓ ${lead.company}` : "Lead found"
      });
      return true;
    }
    buildPageUrl(baseUrl, page, paramName = "page") {
      const url = new URL(baseUrl);
      if (page > 1) {
        url.searchParams.set(paramName, page);
      } else {
        url.searchParams.delete(paramName);
      }
      return url.toString();
    }
    /**
     * Record that at least one card/link candidate was matched on the given document.
     */
    markCandidatesSeen(count = 1, doc = null) {
      if (doc && !this._lastPageDoc) {
        this._lastPageDoc = doc;
      } else if (doc && count > 0) {
        this._lastPageDoc = doc;
      }
      if (count > 0) {
        this._sawAnyCandidate = true;
      }
    }
    /**
     * Heuristic check to distinguish a genuine 0-result page from a broken portal selector.
     */
    hasExplicitZeroResults(doc) {
      if (!doc) return false;
      const trefferEl = doc.querySelector && doc.querySelector(".sttrefferanz");
      if (trefferEl) {
        const trefferTxt = (trefferEl.textContent || "").trim();
        if (/^0(?:\s+treffer)?$/i.test(trefferTxt)) return true;
      }
      const text = (doc.body?.textContent || doc.textContent || "").replace(/\s+/g, " ").trim();
      if (!text) return false;
      return /\b0\s*(?:ergebnisse|treffer|anzeigen|angebote|ausbildungspl[äa]tze|stellen|results)\b/i.test(text) || /\bkeine\s+(?:passenden\s+)?(?:ergebnisse|treffer|angebote|stellen|ausbildungspl[äa]tze)\b/i.test(text) || /leider\s+(?:keine|wurden\s+keine)\s+(?:ergebnisse|treffer|angebote|stellen)/i.test(text);
    }
    /**
     * Process items in bounded concurrent batches with pause/limit guards and jitter.
     */
    async processBatch(items, {
      batchSize = 3,
      adaptiveRemaining = false,
      isSeen = null,
      markSeen = null,
      worker,
      jitterRangeMs = null,
      persistSession = true,
      onChunkStart = null
    } = {}) {
      const queue = Array.isArray(items) ? isSeen ? items.filter((item) => !isSeen(item)) : items : [];
      let processedCount = 0;
      for (let i = 0; i < queue.length; ) {
        if (!this.canContinue()) break;
        if (onChunkStart) await onChunkStart(i, queue);
        if (!await this.waitIfPaused()) {
          return { processedCount, pausedOut: true };
        }
        const remaining = Math.max(this.targetLimit - this.portalCount, 1);
        const effectiveSize = adaptiveRemaining && remaining <= batchSize ? 1 : Math.min(batchSize, remaining);
        const chunk = queue.slice(i, i + effectiveSize);
        if (chunk.length === 0) break;
        i += chunk.length;
        this.processedHits += chunk.length;
        processedCount += chunk.length;
        await Promise.allSettled(
          chunk.map(async (item, offset) => {
            if (!this.canContinue()) return null;
            if (markSeen) markSeen(item);
            return worker(item, offset);
          })
        );
        if (persistSession) {
          await this.saveSession({}, false);
        }
        if (i < queue.length && this.canContinue() && jitterRangeMs) {
          const [minMs, maxMs] = Array.isArray(jitterRangeMs) ? jitterRangeMs : [jitterRangeMs, jitterRangeMs];
          const delay = minMs + (maxMs > minMs ? Math.floor(Math.random() * (maxMs - minMs)) : 0);
          if (delay > 0) await sleep(delay);
        }
      }
      return { processedCount, pausedOut: false };
    }
    static _leadKey(row) {
      if (!row) return "";
      return `${String(row.email || "").trim().toLowerCase()}|${String(row.company || "").trim().toLowerCase()}|${row.extractedAt || ""}`;
    }
    /**
     * Keep scraper settings and lead deletions live-synchronized across tabs via chrome.storage.onChanged.
     */
    attachStorageSyncListener() {
      if (this._storageListenerAttached || typeof chrome === "undefined" || !chrome.storage || !chrome.storage.onChanged || typeof chrome.storage.onChanged.addListener !== "function") {
        return;
      }
      this._storageListenerAttached = true;
      this._onStorageChanged = (changes, areaName) => {
        if (areaName !== "local" || !changes) return;
        if (changes.notifyCaptcha) {
          this.settings.notifyCaptcha = changes.notifyCaptcha.newValue === true;
        }
        if (changes.notifyFinish) {
          this.settings.notifyFinish = changes.notifyFinish.newValue !== false;
        }
        if (changes.autoExport) {
          this.settings.autoExport = changes.autoExport.newValue === true;
        }
        if (changes.deepEmailLookup) {
          this.settings.deepEmailLookup = changes.deepEmailLookup.newValue === true;
        }
        const syncEvent = changes.scrapedDataSync?.newValue;
        if (syncEvent && syncEvent.action === "remove" && Array.isArray(syncEvent.keys) && syncEvent.keys.length > 0 && syncEvent.nonce !== this._lastSyncNonce) {
          this._lastSyncNonce = syncEvent.nonce;
          const removeSet = new Set(syncEvent.keys);
          let removedFromCurrentRun = 0;
          this.scrapedData = this.scrapedData.filter((d) => {
            if (!d) return false;
            if (removeSet.has(_BaseScraper._leadKey(d))) {
              if (d.source === this.portalSource && (!this.sessionId || d.sessionId === this.sessionId)) {
                removedFromCurrentRun++;
              }
              return false;
            }
            return true;
          });
          this._seenEmails = new Set(
            this.scrapedData.filter((d) => d && d.email).map((d) => String(d.email).trim().toLowerCase())
          );
          this.portalCount = this.scrapedData.filter((d) => d && d.source === this.portalSource).length;
          if (removedFromCurrentRun > 0) {
            this.runCount = Math.max(0, this.runCount - removedFromCurrentRun);
            if (this.runLimit !== null) {
              this.targetLimit = this.portalCount - this.runCount + this.runLimit;
            }
          }
          return;
        }
        if (this.isScraping && changes.isScraping?.newValue === false && changes.scrapedData && Array.isArray(changes.scrapedData.newValue) && changes.scrapedData.newValue.length === 0) {
          this.isScraping = false;
          this.isPaused = false;
          this.scrapedData = [];
          this._seenEmails.clear();
          this.portalCount = 0;
          this.runCount = 0;
          this.runLimit = null;
          return;
        }
        if (!changes.scrapedDataSync && changes.scrapedData && Array.isArray(changes.scrapedData.newValue)) {
          const nextList = changes.scrapedData.newValue;
          const canSync = (!this._isScrapingLoopActive || this.isPaused && nextList.length === 0) && nextList.length !== this.scrapedData.length;
          if (canSync) {
            this.scrapedData = nextList;
            this._seenEmails = new Set(
              nextList.filter((d) => d && d.email).map((d) => String(d.email).trim().toLowerCase())
            );
            this.portalCount = nextList.filter((d) => d && d.source === this.portalSource).length;
          }
        }
      };
      chrome.storage.onChanged.addListener(this._onStorageChanged);
    }
    async fallbackDeepEmailLookup(website, contextName = "", timeoutMs = 5e3) {
      if (!this.settings.deepEmailLookup || !website) return "";
      const prefix = contextName || this.portalSource;
      try {
        const email = await crawlWebsiteForEmailWithTimeout(website, timeoutMs);
        if (email) {
          console.log(`[${prefix}] ✓ Deep Lookup found email: ${email} (${website})`);
          return email;
        }
      } catch (e) {
        console.warn(`[${prefix}] Deep Lookup error for ${website}:`, e);
      }
      return "";
    }
    sendProgress(title, status = null) {
      safeSendMessage({
        action: "progress",
        tabId: this.tabId,
        portal: this.portalSource,
        count: this.scrapedData.length,
        portalCount: this.portalCount,
        runCount: this.runCount,
        runLimit: this.runLimit,
        currentTitle: title,
        ...status ? { status } : {}
      });
    }
    async finish(extra = {}) {
      const { doc: extraDoc, silent, ...restExtra } = extra;
      const isSilent = silent !== void 0 ? Boolean(silent) : this._silentFinish;
      this._silentFinish = false;
      const docForDrift = extraDoc || this._lastPageDoc || (typeof document !== "undefined" ? document : null);
      const hasDocStructure = Boolean(
        docForDrift && ((docForDrift.body?.textContent || "").trim().length > 80 || typeof docForDrift.querySelectorAll === "function" && docForDrift.querySelectorAll("a, article, li, section, h1, h2").length >= 3)
      );
      const selectorDrift = restExtra.selectorDrift !== void 0 ? Boolean(restExtra.selectorDrift) : Boolean(
        !this._sawAnyCandidate && this.portalCount === 0 && this.processedHits === 0 && hasDocStructure && !this.hasExplicitZeroResults(docForDrift)
      );
      if (selectorDrift) {
        console.warn(
          `[${this.portalSource}] Selector drift detected: page has content but 0 listing selectors matched.`
        );
      }
      if (!isSilent && this.settings.notifyFinish) {
        playAudioSafely(this.finishedSound);
      }
      this.isScraping = false;
      this.isPaused = false;
      await this.clearSession();
      const durationMs = this.startTime ? Date.now() - this.startTime : 0;
      const elapsedSec = Math.floor(durationMs / 1e3);
      const elapsedMin = durationMs / 6e4;
      const minSec = `${Math.floor(elapsedSec / 60)}:${(elapsedSec % 60).toString().padStart(2, "0")}`;
      const displayCount = this._startOpts?.perRunLimit ? this.runCount : this.portalCount;
      const speedCount = this.runCount || (this.sessionId ? 0 : displayCount);
      const speedStr = durationMs >= 2e3 && elapsedMin > 0 ? (speedCount / elapsedMin).toFixed(1) + "/min" : "—";
      await StorageHelper.setMultiple({
        scrapedData: this.scrapedData,
        isScraping: false,
        isPaused: false,
        activeTabId: null,
        lastDisplayCount: displayCount,
        finalElapsed: minSec,
        finalSpeed: speedStr,
        activePortal: this.portalSource
      });
      const totalChecked = restExtra.totalChecked ?? (this.processedHits || displayCount);
      if (!isSilent) {
        const sessionLeads = this.scrapedData.filter(
          (d) => d && (this.sessionId ? d.sessionId === this.sessionId : d.source === this.portalSource)
        );
        const snapshotLeads = this.sessionId ? sessionLeads : this.scrapedData.filter((d) => d && d.source === this.portalSource);
        const historyCount = this.sessionId ? sessionLeads.length : this.portalCount;
        await _BaseScraper.recordSessionHistory({
          id: this.sessionId || void 0,
          count: historyCount,
          portal: this.portalSource,
          totalChecked,
          durationMs,
          leads: snapshotLeads
        });
      }
      const autoExported = isSilent ? false : await Promise.resolve(triggerAutoExport(this.scrapedData, this.settings));
      safeSendMessage({
        action: "finished",
        tabId: this.tabId,
        portal: this.portalSource,
        count: this.scrapedData.length,
        portalCount: this.portalCount,
        runCount: this.runCount,
        runLimit: this.runLimit,
        totalChecked,
        autoExported: Boolean(autoExported),
        selectorDrift,
        ...restExtra
      });
    }
    static async recordSessionHistory({ id, count, portal = "Unknown", totalChecked, durationMs = 0, leads = null }) {
      const evaluated = typeof totalChecked === "number" && totalChecked >= count ? totalChecked : count;
      const result = await StorageHelper.get(["scrapingHistory", "lifetimeStats", "sessionDatasets"]);
      const history = result.scrapingHistory || [];
      let stats = result.lifetimeStats;
      if (!stats || typeof stats.totalLeads !== "number") {
        stats = { totalLeads: 0, totalChecked: 0, sessionsCount: 0, portalStats: {} };
        history.forEach((s) => {
          const p = s.portal || "Unknown";
          const leadsCount = s.leadsFound || 0;
          const checked = s.totalChecked || leadsCount;
          stats.totalLeads += leadsCount;
          stats.totalChecked += checked;
          stats.sessionsCount += 1;
          if (!stats.portalStats[p]) stats.portalStats[p] = { leads: 0, checked: 0 };
          stats.portalStats[p].leads += leadsCount;
          stats.portalStats[p].checked += checked;
        });
      }
      stats.totalLeads = (stats.totalLeads || 0) + count;
      stats.totalChecked = (stats.totalChecked || 0) + evaluated;
      stats.sessionsCount = (stats.sessionsCount || 0) + 1;
      if (!stats.portalStats) stats.portalStats = {};
      if (!stats.portalStats[portal]) stats.portalStats[portal] = { leads: 0, checked: 0 };
      stats.portalStats[portal].leads += count;
      stats.portalStats[portal].checked += evaluated;
      const sessionId = id || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      history.unshift({
        id: sessionId,
        portal,
        date: (/* @__PURE__ */ new Date()).toISOString(),
        leadsFound: count,
        totalChecked: evaluated,
        durationMs: durationMs || 0
      });
      if (history.length > 20) history.length = 20;
      const rawDatasets = result.sessionDatasets && typeof result.sessionDatasets === "object" ? { ...result.sessionDatasets } : {};
      if (Array.isArray(leads) && leads.length > 0) {
        rawDatasets[sessionId] = leads.map((l) => ({
          company: l.company || "",
          jobTitle: l.jobTitle || "",
          email: l.email || "",
          address: l.address || "",
          contact: l.contact || "",
          website: l.website || "",
          link: l.link || "",
          phone: l.phone || "",
          source: l.source || portal,
          extractedAt: l.extractedAt || ""
        }));
      }
      const validIds = new Set(history.slice(0, 15).map((h) => h.id));
      for (const k of Object.keys(rawDatasets)) {
        if (!validIds.has(k)) delete rawDatasets[k];
      }
      const maxBytes = 2 * 1024 * 1024;
      const orderedNewestFirst = history.map((h) => h.id).filter((hId) => rawDatasets[hId]);
      while (orderedNewestFirst.length > 1 && JSON.stringify(rawDatasets).length > maxBytes) {
        const oldest = orderedNewestFirst.pop();
        delete rawDatasets[oldest];
      }
      await StorageHelper.setMultiple({
        scrapingHistory: history,
        lifetimeStats: stats,
        sessionDatasets: rawDatasets
      });
    }
    async countResults() {
      return "?";
    }
    attachMessageListener() {
      chrome.runtime.onMessage.addListener(
        createScraperMessageHandler(
          () => ({ isScraping: this.isScraping, isPaused: this.isPaused }),
          {
            onSettings: (s) => {
              this.settings = { ...this.settings, ...s };
              StorageHelper.setMultiple(this.settings);
            },
            onUpdateLimit: (limit) => {
              if (this.runLimit !== null || this._startOpts?.perRunLimit) {
                const nextRunLimit = limit || 50;
                this.runLimit = nextRunLimit;
                this.targetLimit = this.portalCount - this.runCount + nextRunLimit;
              } else {
                this.targetLimit = limit;
              }
            },
            onPause: () => {
              this.pause();
            },
            onResume: () => {
              this.resume();
            },
            onStop: () => {
              this.stop();
            },
            stop: (request, sendResponse) => {
              this.stop();
              sendResponse({ status: "stopped" });
            },
            start: (request, sendResponse) => {
              const limit = request.limit || this.targetLimit || 50;
              const reset = Boolean(request.reset);
              if (request.tabId) this.tabId = request.tabId;
              this.start(limit, reset, request.tabId, {
                perRunLimit: Boolean(request.perRunLimit),
                silentFinish: Boolean(request.silentFinish),
                queueKeyword: request.queueKeyword || "",
                queueCity: request.queueCity || "",
                queueSessionId: request.queueSessionId || ""
              });
              sendResponse({ status: "started" });
            },
            reset: (request, sendResponse) => {
              this.reset();
              sendResponse({ status: "reset" });
            },
            getData: async (request, sendResponse) => {
              if (!this.scrapedData || this.scrapedData.length === 0) {
                const fresh = await StorageHelper.get(["scrapedData"]);
                if (fresh && fresh.scrapedData && Array.isArray(fresh.scrapedData)) {
                  this.scrapedData = fresh.scrapedData;
                  this.portalCount = this.scrapedData.filter((d) => d.source === this.portalSource).length;
                }
              } else {
                StorageHelper.setMultiple({
                  scrapedData: this.scrapedData,
                  lastDisplayCount: this._startOpts?.perRunLimit ? this.runCount : this.portalCount,
                  activePortal: this.portalSource
                });
              }
              sendResponse({ data: this.scrapedData || [] });
            },
            getInitialInfo: async (request, sendResponse) => {
              if (!this.scrapedData || this.scrapedData.length === 0) {
                const fresh = await StorageHelper.get(["scrapedData"]);
                if (fresh && fresh.scrapedData && Array.isArray(fresh.scrapedData)) {
                  this.scrapedData = fresh.scrapedData;
                }
              } else {
                StorageHelper.setMultiple({
                  scrapedData: this.scrapedData,
                  lastDisplayCount: this._startOpts?.perRunLimit ? this.runCount : this.portalCount,
                  activePortal: this.portalSource
                });
              }
              const total = await Promise.resolve(this.countResults());
              this.portalCount = (this.scrapedData || []).filter((d) => d.source === this.portalSource).length;
              sendResponse({
                total,
                scrapedCount: this.portalCount,
                runCount: this.runCount,
                runLimit: this.runLimit,
                isScraping: this.isScraping,
                isPaused: this.isPaused
              });
            },
            countResults: async (request, sendResponse) => {
              const total = await Promise.resolve(this.countResults());
              sendResponse({ total });
            }
          }
        )
      );
    }
  };

  // src/core/extractors.js
  var companyProfileWebsiteCache = new PersistentLRUCache({
    storageKey: "companyProfileWebsiteCache",
    maxEntries: 500,
    positiveTtlMs: 7 * 24 * 60 * 60 * 1e3,
    negativeTtlMs: 24 * 60 * 60 * 1e3
  });
  function normalizePhoneCandidate(raw) {
    if (!raw) return "";
    const candidate = decodeHtmlEntities(String(raw)).replace(/^(?:telefon|t[eé]l[eé]phone|tel|fon|phone|mobil|mobile|anrufen)\b[.:]*\s*/i, "").replace(/\s*gratis anrufen!?\s*$/i, "").replace(/\s+/g, " ").trim();
    if (!candidate || /^(?:null|undefined|none|n\/a|-+|k\.?\s*a\.?)$/i.test(candidate)) return "";
    const digits = candidate.replace(/\D/g, "");
    return digits.length >= 6 ? candidate : "";
  }
  var IGNORED_COMPANY_DOMAINS = [
    "facebook.com",
    "instagram.com",
    "linkedin.com",
    "xing.com",
    "xing.de",
    "twitter.com",
    "x.com",
    "youtube.com",
    "tiktok.com",
    "pinterest.com",
    "vimeo.com",
    "google.com",
    "google.de",
    "goo.gl",
    "maps.app.goo.gl",
    "apple.com",
    "kununu.com",
    "glassdoor.de",
    "glassdoor.com",
    "play.google.com",
    "apps.apple.com",
    "whatsapp.com",
    "t.me",
    "bit.ly",
    "lnkd.in",
    "t.co",
    "cookiebot.com",
    "usercentrics.eu",
    "consentmanager.net",
    "onetrust.com",
    "trustpilot.com",
    "provenexpert.com",
    "fonts.googleapis.com",
    "w3.org",
    "schema.org",
    "creativecommons.org",
    "arbeitsagentur.de",
    "ausbildung.de",
    "aubi-plus.de",
    "azubi.de",
    "meinpraktikum.de",
    "praktikum.de",
    "praktikum.info",
    "azubiyo.de",
    "schuelerkarriere.de",
    "einstieg.com",
    "planet-beruf.de",
    "jobware.de",
    "kimeta.de",
    "monster.de",
    "heyjobs.co",
    "dasoertliche.de",
    "stepstone.de",
    "indeed.com",
    "indeed.de",
    "stellenanzeigen.de",
    "talent.com",
    "jooble.org",
    "adzuna.de"
  ];
  function normalizeCandidateUrl(urlStr) {
    if (!urlStr || typeof urlStr !== "string") return "";
    let trimmed = decodeHtmlEntities(urlStr).trim();
    const openCount = (trimmed.match(/\(/g) || []).length;
    const closeCount = (trimmed.match(/\)/g) || []).length;
    if (closeCount > openCount) {
      trimmed = trimmed.replace(/\)+$/, "");
    }
    if (!/^https?:\/\//i.test(trimmed)) {
      trimmed = "https://" + trimmed.replace(/^\/\//, "");
    }
    return trimmed;
  }
  function isValidCompanyUrl(urlStr, currentHost = "") {
    try {
      const normalized = normalizeCandidateUrl(urlStr);
      const parsed = new URL(normalized);
      if (!["http:", "https:"].includes(parsed.protocol)) return false;
      const host = parsed.hostname.toLowerCase();
      const cleanHost = (currentHost || "").replace(/^www\./i, "").toLowerCase();
      if (cleanHost && (host === cleanHost || host.endsWith("." + cleanHost))) return false;
      if (IGNORED_COMPANY_DOMAINS.some((d) => host === d || host.endsWith("." + d))) return false;
      if (/(?:hinweisdsgvo|datenschutz|privacy-policy|cookie-richtlinie)/i.test(parsed.pathname || "")) return false;
      return true;
    } catch {
      return false;
    }
  }
  function cleanCompanyUrl(urlStr) {
    try {
      const normalized = normalizeCandidateUrl(urlStr);
      const parsed = new URL(normalized);
      [
        "utm_source",
        "utm_medium",
        "utm_campaign",
        "utm_term",
        "utm_content",
        "ref",
        "fbclid",
        "gclid",
        "yclid",
        "mc_cid",
        "mc_eid"
      ].forEach((p) => parsed.searchParams.delete(p));
      const search = parsed.search || "";
      return parsed.origin + (parsed.pathname === "/" && !search ? "" : parsed.pathname + search);
    } catch {
      return urlStr;
    }
  }

  // src/scrapers/arbeitsagentur.js
  var ArbeitsagenturScraper = class extends BaseScraper {
    constructor() {
      super({
        portalSource: "Arbeitsagentur",
        sessionKey: "arbeitsagenturScrapingSession"
      });
      this.filtersApplied = false;
      this.currentCardIndex = 0;
      this.captchaSound = typeof Audio !== "undefined" && typeof chrome !== "undefined" && chrome.runtime?.getURL ? new Audio(chrome.runtime.getURL("captcha.mp3")) : null;
    }
    async onSessionRecovered(session) {
      this.filtersApplied = session.filtersApplied || false;
      this.currentCardIndex = session.currentCardIndex || 0;
      const waitingForCaptcha = await StorageHelper.get("waitingForCaptcha", false);
      if (waitingForCaptcha) {
        console.log("[Arbeitsagentur] Was waiting for captcha — auto-pausing to avoid loop.");
        this.isPaused = true;
        await StorageHelper.setMultiple({
          waitingForCaptcha: false,
          isPaused: true
        });
        this.sendProgress("⚠ Captcha — tap Resume after solving", "paused");
        return;
      }
      await super.onSessionRecovered(session);
    }
    async saveSession(extra = {}, includeData = true) {
      return super.saveSession(
        {
          filtersApplied: this.filtersApplied,
          currentCardIndex: this.currentCardIndex,
          ...extra
        },
        includeData
      );
    }
    reset() {
      this.filtersApplied = false;
      this.currentCardIndex = 0;
      StorageHelper.set("waitingForCaptcha", false);
      return super.reset();
    }
    stop() {
      StorageHelper.set("waitingForCaptcha", false);
      return super.stop();
    }
    async countResults() {
      const total = document.getElementById("suchergebnis-h1-anzeige");
      const totalText = total ? (total.innerText || total.textContent || "").replace(/[^0-9]/g, "") : "0";
      return parseInt(totalText, 10) || 0;
    }
    async applyFilter() {
      console.log("[Arbeitsagentur] Checking filter state...");
      const filterToggle = document.getElementById("filter-toggle");
      if (!filterToggle) return;
      const wasExpanded = filterToggle.getAttribute("aria-expanded") === "true";
      if (!wasExpanded) {
        filterToggle.click();
        await waitForElement('input[type="checkbox"][id*="externe"]', 800);
      }
      const extFilter = document.querySelector('input[type="checkbox"][id*="externe"]');
      if (extFilter && !extFilter.checked) {
        console.log("[Arbeitsagentur] Enabling 'no external offers' filter...");
        extFilter.click();
        await sleep(250);
        const applyBtn = document.getElementById("footer-button-modales-slide-in-filter");
        if (applyBtn) {
          console.log("[Arbeitsagentur] Clicking apply filters button...");
          applyBtn.click();
          await sleep(450);
        }
      } else if (!wasExpanded && filterToggle.getAttribute("aria-expanded") === "true") {
        filterToggle.click();
      }
    }
    async handleCaptcha() {
      const captchaForm = document.getElementById("captchaForm") || document.querySelector('form[id*="captcha"]') || document.getElementById("kontaktdaten-captcha-input") || document.querySelector('[id*="kontaktdaten-captcha"]');
      if (captchaForm) {
        console.log("[Arbeitsagentur] Captcha detected!");
        captchaForm.scrollIntoView({ behavior: "smooth", block: "center" });
        await this.saveSession({}, false);
        await StorageHelper.set("waitingForCaptcha", true);
        safeSendMessage({ action: "progress", status: "waiting_captcha", tabId: this.tabId });
        let soundInterval = null;
        if (this.settings.notifyCaptcha && this.captchaSound) {
          playAudioSafely(this.captchaSound);
          soundInterval = setInterval(() => {
            const stillExists = document.getElementById("captchaForm") || document.querySelector('form[id*="captcha"]') || document.getElementById("kontaktdaten-captcha-input") || document.querySelector('[id*="kontaktdaten-captcha"]');
            if (stillExists && this.isScraping) {
              playAudioSafely(this.captchaSound);
            } else {
              clearInterval(soundInterval);
            }
          }, 4e3);
        }
        const notice = document.createElement("div");
        notice.id = "scraper-notice";
        notice.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #161a23;
        color: #f8fafc;
        padding: 0;
        border-radius: 14px;
        z-index: 10000;
        box-shadow: 0 20px 40px rgba(0,0,0,0.5);
        font-family: 'Inter', 'Segoe UI', sans-serif;
        max-width: 340px;
        width: 340px;
        border: 1px solid #2d333f;
        border-top: 3px solid #f59e0b;
        overflow: hidden;
      `;
        const header = document.createElement("div");
        header.style.cssText = "display:flex;align-items:center;gap:14px;padding:20px 20px 0;";
        const iconWrap = document.createElement("div");
        iconWrap.style.cssText = "width:44px;height:44px;border-radius:50%;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.25);display:flex;align-items:center;justify-content:center;color:#f59e0b;";
        iconWrap.appendChild(
          createSvgIcon({
            width: 22,
            height: 22,
            children: [["path", { d: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" }]]
          })
        );
        const title = document.createElement("h3");
        title.style.cssText = "margin:0;font-size:16px;font-weight:700;color:#f8fafc;";
        title.textContent = "Captcha Detected";
        header.append(iconWrap, title);
        const body = document.createElement("div");
        body.style.cssText = "padding:10px 20px 20px 78px;";
        const desc = document.createElement("p");
        desc.style.cssText = "margin:0;font-size:13px;color:#94a3b8;line-height:1.5;";
        desc.textContent = "A captcha has appeared. Please solve it manually to continue scraping.";
        const badge = document.createElement("div");
        badge.style.cssText = "display:inline-flex;align-items:center;gap:6px;margin-top:12px;padding:5px 10px;background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.15);border-radius:6px;font-size:11px;font-weight:600;color:#f59e0b;text-transform:uppercase;";
        badge.textContent = "Waiting for solve";
        body.append(desc, badge);
        notice.append(header, body);
        document.body.appendChild(notice);
        while (this.isScraping && (document.getElementById("captchaForm") || document.querySelector('form[id*="captcha"]') || document.getElementById("kontaktdaten-captcha-input") || document.querySelector('[id*="kontaktdaten-captcha"]'))) {
          await sleep(1e3);
        }
        await StorageHelper.set("waitingForCaptcha", false);
        if (soundInterval) clearInterval(soundInterval);
        if (notice) notice.remove();
        return true;
      }
      return false;
    }
    extractInfo() {
      const addressParent = document.getElementById("detail-bewerbung-adresse");
      const mailElement = document.getElementById("detail-bewerbung-mail");
      const phoneElement = document.getElementById("detail-bewerbung-telefon-Telefon") || document.getElementById("detail-bewerbung-telefon") || document.querySelector('[id*="detail-bewerbung-telefon"]');
      const descContainer = document.getElementById("detail-beschreibung-text-container");
      const websiteCandidates = [
        document.querySelector("#agdarstellung-websitelink"),
        document.querySelector('[id*="websitelink"]'),
        ...Array.from(document.querySelectorAll('.detail-bewerbung a[href^="http"]'))
      ].filter(Boolean);
      const getLinkHref = (el) => (el.getAttribute && el.getAttribute("href") || el.href || "").trim();
      const websiteEl = websiteCandidates.find((el) => isValidCompanyUrl(getLinkHref(el), "arbeitsagentur.de")) || null;
      const websiteHref = websiteEl ? cleanCompanyUrl(getLinkHref(websiteEl)) : "";
      if (!mailElement && !descContainer && !websiteHref) {
        return null;
      }
      let company = "";
      let contact = "";
      let address = "";
      let phone = "";
      const decodeEmailCandidate = (raw) => {
        let decoded = (raw || "").trim();
        if (/%[0-9a-f]{2}/i.test(decoded)) {
          try {
            decoded = decodeURIComponent(decoded);
          } catch {
          }
        }
        return decodeHtmlEntities(decoded).trim().toLowerCase();
      };
      const readPhoneFromEl = (el) => {
        if (!el) return "";
        const href = (el.getAttribute && el.getAttribute("href") || el.href || "").trim();
        const raw = /^tel:/i.test(href) ? href.replace(/^tel:/i, "") : el.innerText || el.textContent || "";
        return normalizePhoneCandidate(raw);
      };
      let email = "";
      if (mailElement) {
        const href = mailElement.getAttribute && mailElement.getAttribute("href") || "";
        const mailtoMatch = href.match(/^mailto:([^?\s]+)/i);
        if (mailtoMatch) {
          email = decodeEmailCandidate(mailtoMatch[1]);
        }
        if (!email) {
          email = decodeEmailCandidate(mailElement.innerText || mailElement.textContent || "");
        }
      }
      if (!email && descContainer) {
        email = extractEmailFromHtml(descContainer.innerHTML, "arbeitsagentur.de");
      }
      if (email && !isValidEmail(email)) {
        email = "";
      }
      if (phoneElement) {
        phone = readPhoneFromEl(phoneElement);
      }
      if (addressParent) {
        const html = addressParent.innerHTML || addressParent.textContent || "";
        const lines = html.split(/<br\s*\/?>/i).map((l) => decodeHtmlEntities(l.trim().replace(/<.*?>/g, "")).trim()).filter((l) => l && !/^(?:deutschland|germany)$/i.test(l));
        const isStreetLine = (line) => {
          if (!line) return false;
          if (/^\s*postfach\b/i.test(line)) return true;
          if (/\b(?:gmbh|ag|kg|ohg|ug|mbh|kgaa|se|gbr|e\.?\s*[vk]\.?|inc\.?|ltd\.?|stiftung|klinikum|hospital|stadtwerke|landratsamt)\b/i.test(
            line
          )) {
            return false;
          }
          const hasStreetWord = /(?:^|\s|[-/])(?:straße|strasse|str\.?(?=\s|$)|weg|platz|allee|ring|damm|gasse|hof|markt|chaussee|ufer|steig|stiege|bogen|wall|tor|park|campus|zeile|graben|promenade|kai|feld)(?=\s|$|\d)|\S+(?:straße|strasse|str\.?(?=\s|$)|weg|platz|allee|ring|damm|gasse|chaussee|ufer|steig|graben|promenade)(?=\s|$|\d)/i.test(
            line
          );
          const hasPrepStreet = /^(?:am|im|an\s+der|auf\s+dem|auf\s+der|in\s+der|vor\s+dem|zu\s+der|zum|zur|unter\s+den|bei\s+der)\s+\S+/i.test(
            line
          );
          const hasHouseNumber = /(?:^\d|\s\d|\d\s*$)/.test(line);
          return (hasStreetWord || hasPrepStreet) && hasHouseNumber;
        };
        const plzLine = lines.find((l) => /^(?:(?:D|DE|A|AT|CH)[-\s]?)?\d{4,5}\b/i.test(l)) || "";
        const isDistrictLine = (line, nextLine) => {
          if (!line || !nextLine || !isStreetLine(nextLine)) return false;
          if (/^(?:herr|frau|mr\.?|mrs\.?|ms\.?|dr\.?|prof\.?|c\/o)\b/i.test(line)) return false;
          if (/^(?:ot|ortsteil|stadtteil)\b/i.test(line)) return true;
          return Boolean(plzLine && plzLine.toLowerCase().includes(line.toLowerCase()));
        };
        if (isStreetLine(lines[0])) {
          company = "";
          contact = "";
          address = lines.join(", ");
        } else {
          company = lines[0] || "";
          if (lines.length > 1 && isStreetLine(lines[1])) {
            contact = "";
            address = lines.slice(1).join(", ");
          } else if (lines.length > 2 && isDistrictLine(lines[1], lines[2])) {
            contact = "";
            address = lines.slice(1).join(", ");
          } else if (lines.length > 1) {
            contact = lines[1] || "";
            address = lines.slice(2).join(", ");
          }
        }
      }
      const isSectionHeading = (text) => /^(?:das wichtigste im überblick|informationen zur bewerbung|stellenbeschreibung|aufgaben|ihr profil|wir bieten|über uns|kontakt|sonstige angaben(?:\s+zur\s+bewerbung)?)$/i.test(
        (text || "").trim()
      );
      if (!company || isSectionHeading(company)) {
        company = "";
        const employerSelectors = [
          "#agdarstellung-arbeitgeber",
          "#detail-kopfbereich-arbeitgeber",
          '[id*="kopfbereich-arbeitgeber"]',
          ".arbeitgeber-name",
          '[data-testid*="arbeitgeber"]',
          '[id*="detail-kopfbereich"] h2',
          ".ergebnis-details h2"
        ];
        for (const sel of employerSelectors) {
          const el = document.querySelector(sel);
          if (!el) continue;
          const text = el.textContent.replace(/\s+/g, " ").trim();
          if (text && text.length < 120 && !isSectionHeading(text)) {
            company = text;
            break;
          }
        }
      }
      if (!company || isSectionHeading(company)) {
        const activeCard = document.querySelector(
          '[id^="ergebnisliste-item-"].active, [id^="ergebnisliste-item-"][aria-selected="true"]'
        );
        if (activeCard) {
          const empEl = activeCard.querySelector('[class*="arbeitgeber"], [data-testid*="arbeitgeber"], [class*="employer"]');
          if (empEl) {
            const text = empEl.textContent.replace(/\s+/g, " ").trim();
            if (text && text.length < 120 && !isSectionHeading(text)) company = text;
          }
        }
      }
      if (!contact) {
        const contactBlock = document.querySelector(".bewerbung-ansprechpartner") || document.getElementById("detail-bewerbung-ansprechpartner") || document.querySelector('[id*="ansprechpartner"]');
        if (contactBlock) {
          contact = (contactBlock.innerText || contactBlock.textContent || "").trim().replace(/\s+/g, " ");
        }
      }
      if (contact) {
        contact = contact.replace(/\s+/g, " ").replace(/\b([A-Za-zÀ-ÿ\-]{2,}\s+[A-Za-zÀ-ÿ\-]{2,})\s+\1\b/gi, "$1").trim();
      }
      if (!phone) {
        const altPhoneEl = document.getElementById("detail-bewerbung-telefon-Fax") || document.getElementById("detail-bewerbung-telefon-Mobil") || document.querySelector('[id*="detail-bewerbung-telefon"]');
        if (altPhoneEl) {
          phone = readPhoneFromEl(altPhoneEl);
        }
      }
      if (!email && !websiteHref && !company) {
        return null;
      }
      let jobTitle = "";
      const detailTitleEl = document.querySelector("#detail-kopfbereich-titel") || document.querySelector('[id*="detail-kopfbereich"] h1') || document.querySelector('[id*="detail-kopfbereich"] h2');
      if (detailTitleEl) {
        const candidate = detailTitleEl.textContent.trim();
        if (candidate && candidate.toLowerCase() !== company.toLowerCase()) {
          jobTitle = candidate;
        }
      }
      if (!jobTitle) {
        const activeCard = document.querySelector(
          '[id^="ergebnisliste-item-"].active, [id^="ergebnisliste-item-"][aria-selected="true"]'
        );
        if (activeCard) {
          const tEl = activeCard.querySelector('h2, h3, [class*="titel"]');
          const candidate = tEl ? tEl.textContent.trim() : "";
          if (candidate && candidate.toLowerCase() !== company.toLowerCase()) {
            jobTitle = candidate;
          }
        }
      }
      return {
        company: (company || "").replace(/\s+/g, " ").trim() || "Unknown",
        jobTitle: (jobTitle || "").replace(/\s+/g, " ").trim(),
        contact,
        address,
        email,
        phone,
        link: websiteHref
      };
    }
    getCardElements() {
      const all = Array.from(document.querySelectorAll('[id^="ergebnisliste-item-"]'));
      const topLevel = all.filter((el) => /^ergebnisliste-item-\d+$/.test(el.id));
      if (topLevel.length > 0) return topLevel;
      return all.filter((el) => !el.parentElement?.closest?.('[id^="ergebnisliste-item-"]'));
    }
    async scrape() {
      if (!this.filtersApplied) {
        await this.applyFilter();
        this.filtersApplied = true;
        await this.saveSession({}, false);
      }
      const viewTab = document.getElementById("ansicht-auswahl-tabbar-item-1");
      if (viewTab && viewTab.getAttribute("aria-selected") !== "true" && !viewTab.classList?.contains("active")) {
        console.log("[Arbeitsagentur] Switching to list view...");
        viewTab.click();
        await waitForElement('[id^="ergebnisliste-item-"]', 2500);
        await sleep(120);
      } else if (!document.querySelector('[id^="ergebnisliste-item-"]')) {
        await waitForElement('[id^="ergebnisliste-item-"]', 2500);
      }
      const getContactSignature = () => {
        const mail = document.getElementById("detail-bewerbung-mail")?.textContent?.trim() || "";
        const addr = document.getElementById("detail-bewerbung-adresse")?.textContent?.trim() || "";
        const web = document.getElementById("agdarstellung-websitelink")?.getAttribute?.("href") || document.getElementById("agdarstellung-websitelink")?.href || "";
        const hasBtn = document.getElementById("detailansicht-zur-bewerbung") ? "1" : "0";
        return `${mail}|${addr}|${web}|${hasBtn}`;
      };
      const getPanelSignature = () => {
        const title = document.getElementById("detail-kopfbereich-titel")?.textContent?.trim() || "";
        const emp = document.getElementById("agdarstellung-arbeitgeber")?.textContent?.trim() || document.querySelector(".arbeitgeber-name")?.textContent?.trim() || "";
        const descHead = document.getElementById("detail-beschreibung-text-container")?.textContent?.slice(0, 80)?.trim() || "";
        const refText = document.querySelector('[id*="referenz"], [class*="referenznummer"]')?.textContent?.trim() || "";
        return `${title}|${emp}|${descHead}|${refText}|${getContactSignature()}`;
      };
      const hasRenderableDetail = () => Boolean(
        document.getElementById("detailansicht-zur-bewerbung") || document.getElementById("detail-bewerbung-mail") || document.getElementById("detail-bewerbung-adresse") || document.getElementById("agdarstellung-websitelink") || document.getElementById("detail-kopfbereich-titel")?.textContent?.trim() || document.getElementById("detail-beschreibung-text-container")?.textContent?.trim()
      );
      const hasContactEl = () => Boolean(
        document.getElementById("detail-bewerbung-mail") || document.getElementById("detail-bewerbung-adresse") || document.getElementById("detailansicht-zur-bewerbung") || document.getElementById("agdarstellung-websitelink") || hasCaptchaEl()
      );
      const hasCaptchaEl = () => Boolean(
        document.getElementById("captchaForm") || document.querySelector('form[id*="captcha"]') || document.getElementById("kontaktdaten-captcha-input") || document.querySelector('[id*="kontaktdaten-captcha"]')
      );
      const activeDeepLookups = /* @__PURE__ */ new Set();
      const enqueueDeepLookup = (leadInfo) => {
        const task = (async () => {
          this.sendProgress(`Checking website: ${leadInfo.company || "Company"}...`);
          const email = await this.fallbackDeepEmailLookup(leadInfo.link, "Arbeitsagentur", 3e3);
          if (!this.isScraping) return false;
          if (this.isPaused && !await this.waitIfPaused()) return false;
          if (!email || !this.canContinue()) return false;
          const added = this.addLead({ ...leadInfo, email }, true);
          if (added) {
            console.log(`[Arbeitsagentur] Extracted (${this.portalCount}/${this.targetLimit}):`, {
              ...leadInfo,
              email
            });
          }
          return added;
        })().finally(() => {
          activeDeepLookups.delete(task);
        });
        activeDeepLookups.add(task);
        return task;
      };
      const flushDeepLookups = async () => {
        if (activeDeepLookups.size > 0) {
          await Promise.allSettled(Array.from(activeDeepLookups));
        }
      };
      let consecutiveNoGrowthLoads = 0;
      while (this.canContinue()) {
        if (!await this.waitIfPaused()) {
          await flushDeepLookups();
          return;
        }
        const cards = this.getCardElements();
        this.markCandidatesSeen(cards.length, document);
        for (let i = this.currentCardIndex; i < cards.length; i++) {
          if (!this.canContinue()) break;
          if (!await this.waitIfPaused()) {
            await flushDeepLookups();
            return;
          }
          const card = cards[i];
          const prevSig = getPanelSignature();
          const prevContactSig = getContactSignature();
          this.sendProgress(`Card ${i + 1} · Liste`);
          card.click();
          await waitForElement(() => {
            if (i === 0) {
              return hasRenderableDetail() ? document.body || document.documentElement || card : null;
            }
            if (hasRenderableDetail() && getPanelSignature() !== prevSig) {
              return document.body || document.documentElement || card;
            }
            return null;
          }, 1200);
          if (i > 0 && (!hasContactEl() || prevContactSig !== "|||0" && getContactSignature() === prevContactSig)) {
            await waitForElement(() => {
              if (hasCaptchaEl()) return document.body || document.documentElement || card;
              if (hasContactEl() && getContactSignature() !== prevContactSig) {
                return document.body || document.documentElement || card;
              }
              return null;
            }, !hasContactEl() ? 450 : 250);
          }
          const rawBewerbungBtn = !document.getElementById("detail-bewerbung-mail") ? document.getElementById("detailansicht-zur-bewerbung") : null;
          const isExternalApplyLink = Boolean(
            rawBewerbungBtn && rawBewerbungBtn.tagName === "A" && (/^https?:/i.test(rawBewerbungBtn.getAttribute?.("href") || "") || rawBewerbungBtn.getAttribute?.("target") === "_blank")
          );
          const bewerbungBtn = rawBewerbungBtn && !isExternalApplyLink ? rawBewerbungBtn : null;
          if (bewerbungBtn) {
            const preBtnSig = getContactSignature();
            const hasAddrAlready = Boolean(document.getElementById("detail-bewerbung-adresse"));
            bewerbungBtn.click();
            await waitForElement(() => {
              if (hasCaptchaEl()) return document.body || document.documentElement || card;
              if (!document.getElementById("detailansicht-zur-bewerbung")) {
                return document.body || document.documentElement || card;
              }
              if (getContactSignature() !== preBtnSig) {
                return document.body || document.documentElement || card;
              }
              return null;
            }, hasAddrAlready ? 400 : 900);
          }
          if (await this.handleCaptcha()) {
            await sleep(300);
            await waitForElement(
              () => document.getElementById("detail-bewerbung-mail") || document.getElementById("detail-bewerbung-adresse"),
              2500
            );
          }
          const info = this.extractInfo();
          let leadAdded = false;
          if (info) {
            if (!info.email && info.link && this.settings.deepEmailLookup) {
              if (activeDeepLookups.size >= 6) {
                await Promise.race(activeDeepLookups);
              }
              if (this.canContinue()) {
                enqueueDeepLookup(info);
              }
            } else if (info.email) {
              leadAdded = this.addLead(info, true);
              if (leadAdded) {
                console.log(`[Arbeitsagentur] Extracted (${this.portalCount}/${this.targetLimit}):`, info);
              }
            }
          }
          await sleepWithThrottle(20, this.tabId);
          this.currentCardIndex = i + 1;
          this.processedHits = Math.max(this.processedHits, this.currentCardIndex);
          if (leadAdded || (i + 1) % 5 === 0 || i === cards.length - 1) {
            await this.saveSession({}, false);
          }
        }
        await flushDeepLookups();
        if (!this.canContinue()) break;
        const loadMoreBtn = document.getElementById("ergebnisliste-ladeweitere-button");
        const canClickLoadMore = loadMoreBtn && !loadMoreBtn.disabled && loadMoreBtn.getAttribute("aria-disabled") !== "true";
        if (canClickLoadMore && this.canContinue()) {
          const prevCount = cards.length;
          if (this.currentCardIndex <= prevCount) {
            this.currentCardIndex = prevCount;
          }
          console.log(`[Arbeitsagentur] Loading more results... (currentCardIndex: ${this.currentCardIndex})`);
          loadMoreBtn.click();
          const newCard = await waitForElement(() => {
            const newCards = this.getCardElements();
            return newCards.length > prevCount ? newCards[prevCount] : null;
          }, 5e3);
          if (newCard) {
            consecutiveNoGrowthLoads = 0;
          } else {
            consecutiveNoGrowthLoads++;
            if (consecutiveNoGrowthLoads >= 2) {
              console.log("[Arbeitsagentur] Load more did not add results after 2 attempts. Stopping.");
              break;
            }
          }
          await sleep(150);
        } else {
          console.log("[Arbeitsagentur] No more results available.");
          break;
        }
      }
      await flushDeepLookups();
      await this.finish({ totalChecked: this.currentCardIndex });
    }
  };
  if (typeof window !== "undefined" && typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id) {
    if (!window._arbeitsagenturScraperInstance) {
      window._arbeitsagenturScraperInstance = new ArbeitsagenturScraper();
      window._arbeitsagenturScraperInstance.init();
    }
  }
})();
