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
  function resolveHref(rawHref, baseOrigin) {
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

  // src/scrapers/gmaps.js
  var GMapsScraper = class extends BaseScraper {
    constructor() {
      super({
        portalSource: "Google Maps",
        sessionKey: "gmapsScrapingSession"
      });
      this.currentPageUrl = null;
      this.currentHitStartIndex = 0;
      this.currentKeyword = "";
      this.BATCH_SIZE = 4;
      this._seenGmapsDomKeys = /* @__PURE__ */ new Set();
    }
    _splitSearchQuery(rawQuery) {
      const clean = (rawQuery || "").trim();
      if (!clean) return { keyword: "", city: "" };
      const inIndex = clean.toLowerCase().lastIndexOf(" in ");
      if (inIndex !== -1) {
        return {
          keyword: clean.substring(0, inIndex).trim(),
          city: clean.substring(inIndex + 4).trim()
        };
      }
      const prefixCityMatch = clean.match(
        /^(.+?)\s+((?:Bad|Sankt|St\.|Schw[äa]bisch|Gro[ßs]|Klein|Neu|Alt)\s+\S+)$/i
      );
      if (prefixCityMatch) {
        return {
          keyword: prefixCityMatch[1].trim(),
          city: prefixCityMatch[2].trim()
        };
      }
      const lastSpace = clean.lastIndexOf(" ");
      if (lastSpace !== -1) {
        return {
          keyword: clean.substring(0, lastSpace).trim(),
          city: clean.substring(lastSpace + 1).trim()
        };
      }
      return { keyword: clean, city: "" };
    }
    extractKwAndCity() {
      if (this._startOpts && this._startOpts.queueKeyword && this._startOpts.queueCity) {
        return {
          keyword: this._startOpts.queueKeyword.trim(),
          city: this._startOpts.queueCity.trim()
        };
      }
      let searchStr = "";
      let pathname = "";
      try {
        if (typeof window !== "undefined" && window.location) {
          searchStr = window.location.search || "";
          pathname = window.location.pathname || new URL(window.location.href).pathname;
        }
      } catch {
      }
      const urlParams = new URLSearchParams(searchStr);
      const kwParam = urlParams.get("kw");
      const ciParam = urlParams.get("ci");
      if (kwParam || ciParam) {
        return {
          keyword: (kwParam || "").trim(),
          city: (ciParam || "").trim()
        };
      }
      const query = urlParams.get("query") || urlParams.get("q") || "";
      if (query) {
        return this._splitSearchQuery(query);
      }
      if (pathname) {
        const parts = pathname.split("/");
        const searchIndex = parts.indexOf("search");
        if (searchIndex !== -1 && parts[searchIndex + 1]) {
          const decodedSearch = decodeURIComponent(parts[searchIndex + 1].replace(/\+/g, " "));
          return this._splitSearchQuery(decodedSearch);
        }
      }
      return { keyword: "", city: "" };
    }
    async countResults() {
      let { keyword, city } = this.extractKwAndCity();
      if (!keyword || !city) {
        const stored = await StorageHelper.get(["lastGmapsKw", "lastGmapsCity"]);
        if (!keyword && stored.lastGmapsKw) keyword = stored.lastGmapsKw;
        if (!city && stored.lastGmapsCity) city = stored.lastGmapsCity;
      }
      this.currentKeyword = keyword || "";
      if (!keyword || !city) return "?";
      const searchUrl = `https://www.dasoertliche.de/?kw=${encodeURIComponent(keyword)}&ci=${encodeURIComponent(
        city
      )}&form_name=search_nat`;
      try {
        let response = await chrome.runtime.sendMessage({
          action: "fetch_text",
          url: searchUrl
        });
        if (response && response.success) {
          let doc = parseHtml(response.text);
          const ortsLink = doc.querySelector('a[href*="zvo_ok=1"]');
          if (ortsLink && !doc.querySelector(".sttrefferanz")) {
            const redirectUrl = resolveHref(
              decodeHtmlEntities(ortsLink.getAttribute("href")),
              "https://www.dasoertliche.de"
            );
            response = await chrome.runtime.sendMessage({
              action: "fetch_text",
              url: redirectUrl
            });
            if (response && response.success) {
              doc = parseHtml(response.text);
            }
          }
          const trefferanz = doc.querySelector(".sttrefferanz");
          if (trefferanz) {
            const text = trefferanz.textContent;
            const matches = text.match(/[\d.]+/);
            if (matches) {
              const numberStr = matches[0].replace(/\./g, "");
              return parseInt(numberStr, 10) || "?";
            }
          }
          return "0";
        }
      } catch (e) {
        console.error("[GMaps] Error counting results:", e);
      }
      return "?";
    }
    extractWebsiteUrl(rawHtml) {
      if (!rawHtml) return "";
      const acceptWebsite = (candidate) => candidate && isValidCompanyUrl(candidate, "dasoertliche.de") ? cleanCompanyUrl(candidate) : "";
      const doc = parseHtml(rawHtml);
      if (doc) {
        const wwwLinks = doc.querySelectorAll(".hitlnk_www, .hitlnk_homepage, a.hitlnk_www_detail, a.website_link");
        for (const wwwLink of wwwLinks) {
          const href = wwwLink.getAttribute("href") || wwwLink.getAttribute("data-href") || "";
          const valid = acceptWebsite(href);
          if (valid) return valid;
        }
        const allLinks = doc.querySelectorAll("a");
        for (const link of allLinks) {
          const text = (link.textContent || "").trim().toLowerCase();
          const href = link.getAttribute("href") || "";
          if ((text.includes("website") || text.includes("webseite") || text.includes("homepage") || text.includes("www")) && href.startsWith("http")) {
            const valid = acceptWebsite(href);
            if (valid) return valid;
          }
        }
      }
      const urlMatch = rawHtml.match(/class="[^"]*(?:www|homepage|website)[^"]*"[^>]*href="(https?:\/\/[^"]+)"/i) || rawHtml.match(/href="(https?:\/\/[^"]+)"[^>]*class="[^"]*(?:www|homepage|website)[^"]*"/i);
      if (urlMatch) {
        const valid = acceptWebsite(urlMatch[1]);
        if (valid) return valid;
      }
      if (doc) {
        const detailContent = doc.querySelector(".detail, .detailblock, #detail, .detail_links");
        if (detailContent) {
          for (const extLink of detailContent.querySelectorAll('a[href^="http"]')) {
            const valid = acceptWebsite(extLink.getAttribute("href") || "");
            if (valid) return valid;
          }
        }
      }
      for (const m of rawHtml.matchAll(
        /<a[^>]*href="(https?:\/\/[^"]+)"[^>]*>(?:[^<]*(?:website|webseite|homepage|zur webseite)[^<]*)<\/a>/gi
      )) {
        const valid = acceptWebsite(m[1]);
        if (valid) return valid;
      }
      return "";
    }
    async onSessionRecovered(session) {
      this.currentPageUrl = session.currentPageUrl || null;
      this.currentHitStartIndex = session.currentHitStartIndex || 0;
      if (session.queueKeyword && session.queueCity) {
        this._startOpts = {
          ...this._startOpts || {},
          queueKeyword: session.queueKeyword,
          queueCity: session.queueCity
        };
      }
      await super.onSessionRecovered(session);
    }
    async saveSession(extra = {}, includeData = true) {
      return super.saveSession(
        {
          currentPageUrl: this.currentPageUrl,
          currentHitStartIndex: this.currentHitStartIndex,
          queueKeyword: this._startOpts?.queueKeyword || "",
          queueCity: this._startOpts?.queueCity || "",
          ...extra
        },
        includeData
      );
    }
    reset() {
      this.currentPageUrl = null;
      this.currentHitStartIndex = 0;
      this._seenGmapsDomKeys.clear();
      return super.reset();
    }
    hasGoogleMapsDom(doc = typeof document !== "undefined" ? document : null) {
      if (!doc || typeof doc.querySelector !== "function") return false;
      return Boolean(
        doc.querySelector('[role="feed"], a.hfpxzc, [role="article"], a[data-item-id="authority"], h1.DUwDvf')
      );
    }
    extractActiveGoogleMapsPanel(doc = typeof document !== "undefined" ? document : null) {
      if (!doc || typeof doc.querySelector !== "function") return null;
      const nameEl = doc.querySelector("h1.DUwDvf") || doc.querySelector("h1.fontHeadlineLarge") || doc.querySelector('[role="main"] h1');
      const company = nameEl ? nameEl.textContent.trim() : "";
      const webEl = doc.querySelector('a[data-item-id="authority"]') || doc.querySelector('a[aria-label*="Website:"]') || doc.querySelector('a[aria-label*="Webseite:"]');
      const website = webEl ? (webEl.getAttribute("href") || "").trim() : "";
      const addrEl = doc.querySelector('button[data-item-id="address"]') || doc.querySelector('[data-item-id^="address"]');
      const rawAddress = addrEl ? addrEl.getAttribute("aria-label") || addrEl.textContent || "" : "";
      const address = rawAddress.replace(/^(?:Adresse|Address)\s*:\s*/i, "").trim();
      const phoneEl = doc.querySelector('button[data-item-id^="phone:"]') || doc.querySelector('a[href^="tel:"]');
      const rawPhone = phoneEl ? phoneEl.getAttribute("href")?.startsWith("tel:") ? phoneEl.getAttribute("href").replace(/^tel:/i, "") : phoneEl.getAttribute("aria-label") || phoneEl.textContent || "" : "";
      const phone = normalizePhoneCandidate(rawPhone);
      if (!company && !website) return null;
      return {
        company,
        website,
        address,
        phone,
        link: (typeof window !== "undefined" && window.location ? window.location.href : "") || website
      };
    }
    extractGoogleMapsCardData(cardEl) {
      if (!cardEl) return null;
      const container = typeof cardEl.closest === "function" && (cardEl.closest('[role="article"]') || cardEl.closest(".Nv2PK")) || cardEl;
      const anchor = cardEl.matches && cardEl.matches("a.hfpxzc") ? cardEl : container.querySelector && container.querySelector("a.hfpxzc");
      const titleEl = container.querySelector && container.querySelector(".qBF1Pd, .fontHeadlineSmall, h2, h3");
      const company = anchor && anchor.getAttribute("aria-label") || titleEl && titleEl.textContent || "";
      const cleanCompany = company.trim();
      if (!cleanCompany) return null;
      const rawPlaceHref = anchor ? anchor.getAttribute("href") || "" : "";
      const placeLink = rawPlaceHref ? resolveHref(rawPlaceHref, "https://www.google.com") : "";
      const inlineWebsiteEl = container.querySelector && (container.querySelector('a[data-value="Website"], a[aria-label*="Website"], a[aria-label*="Webseite"]') || Array.from(container.querySelectorAll('a[href^="http"]')).find((a) => {
        const h = (a.getAttribute("href") || "").toLowerCase();
        return h && !h.includes("google.") && !h.includes("gstatic.");
      }));
      const website = inlineWebsiteEl ? (inlineWebsiteEl.getAttribute("href") || "").trim() : "";
      const inlinePhoneEl = container.querySelector && container.querySelector('a[href^="tel:"], .UsdlK');
      let phone = "";
      if (inlinePhoneEl) {
        const telHref = inlinePhoneEl.getAttribute && inlinePhoneEl.getAttribute("href");
        const rawPhone = telHref && /^tel:/i.test(telHref) ? telHref.replace(/^tel:/i, "") : inlinePhoneEl.textContent || "";
        phone = normalizePhoneCandidate(rawPhone);
      }
      const explicitAddrEl = container.querySelector && container.querySelector("[data-item-id='address']");
      let address = explicitAddrEl ? explicitAddrEl.textContent.trim() : "";
      if (!address && container.querySelectorAll) {
        const spanTexts = Array.from(container.querySelectorAll(".W4Efsd span")).map((el) => (el.textContent || "").trim()).filter((t) => {
          if (!t || t === "·" || t.length < 4) return false;
          if (/^\d+(?:[.,]\d+)?(?:\s*\(\d[\d.]*\))?$/.test(t)) return false;
          if (/^(?:geöffnet|geschlossen|open|closed|rund um die uhr)/i.test(t)) return false;
          return true;
        });
        address = spanTexts.find((t) => /\b\d{4,5}\b/.test(t)) || spanTexts.find(
          (t) => /(?:str|straße|strasse|weg|platz|allee|ring|damm|gasse|hof|am\s|im\s)/i.test(t) && /\d/.test(t)
        ) || "";
      }
      const inlineEmail = extractEmailFromHtml(container.innerHTML || "", "google.com");
      return {
        company: cleanCompany,
        address,
        phone,
        website,
        email: inlineEmail,
        link: placeLink || website,
        clickTarget: anchor || container
      };
    }
    async scrapeGoogleMapsDom() {
      if (typeof document === "undefined" || !this.hasGoogleMapsDom(document)) return 0;
      console.log("[GMaps DOM Fallback] Scanning Google Maps DOM for business leads...");
      this.sendProgress("Scanning Google Maps DOM...");
      let addedTotal = 0;
      const seenCardRefs = /* @__PURE__ */ new Set();
      const maxScrolls = Math.min(Math.max(Math.ceil((this.targetLimit || 50) / 5), 5), 30);
      let prevScrollHeight = 0;
      let stagnantScrolls = 0;
      for (let scrollAttempt = 0; scrollAttempt < maxScrolls && this.canContinue(); scrollAttempt++) {
        if (!await this.waitIfPaused()) return addedTotal;
        const rawNodes = Array.from(
          document.querySelectorAll('[role="feed"] [role="article"], [role="feed"] a.hfpxzc, a.hfpxzc')
        );
        const cards = [];
        for (const node of rawNodes) {
          const container = typeof node.closest === "function" && (node.closest('[role="article"]') || node.closest(".Nv2PK")) || node;
          if (seenCardRefs.has(container)) continue;
          seenCardRefs.add(container);
          cards.push(node);
        }
        if (cards.length > 0) {
          stagnantScrolls = 0;
          this.markCandidatesSeen(cards.length, document);
          for (const card of cards) {
            if (!this.canContinue()) break;
            if (!await this.waitIfPaused()) return addedTotal;
            const cardInfo = this.extractGoogleMapsCardData(card);
            if (!cardInfo) continue;
            const domKey = `${cardInfo.company.toLowerCase()}|${cardInfo.link}`;
            if (this._seenGmapsDomKeys.has(domKey)) continue;
            this._seenGmapsDomKeys.add(domKey);
            this.processedHits++;
            this.sendProgress(`Maps DOM: ${cardInfo.company}`);
            let { website, address, phone, email, link } = cardInfo;
            const needsDetailPanel = !email && (!website || !address || !/\b\d{4,5}\b/.test(address) || !phone);
            if (needsDetailPanel && cardInfo.clickTarget && typeof cardInfo.clickTarget.click === "function") {
              const normName = (s) => (s || "").replace(/\s+/g, " ").trim().toLowerCase();
              const expectedName = normName(cardInfo.company);
              cardInfo.clickTarget.click();
              await waitForElement(
                () => {
                  const h = document.querySelector("h1.DUwDvf, h1.fontHeadlineLarge, [role='main'] h1");
                  return h && normName(h.textContent) === expectedName ? h : null;
                },
                1500
              );
              const panelInfo = this.extractActiveGoogleMapsPanel(document);
              if (panelInfo && panelInfo.company && normName(panelInfo.company) === expectedName) {
                website = website || panelInfo.website;
                address = address || panelInfo.address;
                phone = phone || panelInfo.phone;
                link = link || panelInfo.link;
              }
            }
            if (!email && website) {
              email = await this.fallbackDeepEmailLookup(website, "Google Maps DOM");
            }
            if (email) {
              const added = this.addLead(
                {
                  company: cardInfo.company,
                  jobTitle: this.currentKeyword || "",
                  address,
                  phone,
                  email,
                  link: link || website,
                  website: website || ""
                },
                true
              );
              if (added) addedTotal++;
            }
            await sleep(120);
          }
        } else if (scrollAttempt === 0) {
          const panelInfo = this.extractActiveGoogleMapsPanel(document);
          if (panelInfo) {
            this.markCandidatesSeen(1, document);
            this.processedHits++;
            let email = "";
            if (panelInfo.website) {
              email = await this.fallbackDeepEmailLookup(panelInfo.website, "Google Maps DOM");
            }
            if (email && this.addLead({ ...panelInfo, jobTitle: this.currentKeyword || "", email }, true)) {
              addedTotal++;
            }
          }
          break;
        }
        if (!this.canContinue()) break;
        const feed = document.querySelector('[role="feed"]');
        const endOfList = feed && /(?:ende der liste|reached the end)/i.test(feed.textContent || "");
        if (endOfList) break;
        if (feed && typeof feed.scrollTop === "number" && feed.scrollHeight > feed.scrollTop) {
          if (cards.length === 0 && feed.scrollHeight === prevScrollHeight) {
            stagnantScrolls++;
            if (stagnantScrolls >= 2) break;
          }
          prevScrollHeight = feed.scrollHeight;
          feed.scrollTop = feed.scrollHeight;
          await sleep(900);
        } else {
          break;
        }
      }
      return addedTotal;
    }
    async processHit(hit) {
      if (!this.canContinue()) return;
      try {
        const nameLink = hit.querySelector(".hitlnk_name");
        if (!nameLink) return;
        const company = nameLink.textContent.trim();
        const href = nameLink.getAttribute("href");
        const addressElem = hit.querySelector("address");
        const address = addressElem ? addressElem.textContent.trim().replace(/\s+/g, " ") : "";
        const phoneElem = hit.querySelector(".phoneblock");
        const phone = phoneElem ? normalizePhoneCandidate(phoneElem.textContent) : "";
        if (href) {
          const detailUrl = resolveHref(href, "https://www.dasoertliche.de");
          this.processedHits++;
          this.sendProgress(`Checked ${this.processedHits} hits... Scanning ${company}`);
          await sleep(Math.random() * 80 + 20);
          let email = extractEmailFromHtml(hit.innerHTML, "dasoertliche.de");
          let websiteUrl = this.extractWebsiteUrl(hit.innerHTML);
          if (!email) {
            const detailResp = await chrome.runtime.sendMessage({
              action: "fetch_text",
              url: detailUrl
            });
            if (detailResp && detailResp.success) {
              const rawHtml = detailResp.text;
              email = extractEmailFromHtml(rawHtml, "dasoertliche.de");
              websiteUrl = this.extractWebsiteUrl(rawHtml) || websiteUrl;
              if (!email && websiteUrl) {
                email = await this.fallbackDeepEmailLookup(websiteUrl, "GMaps");
              }
            }
          }
          if (email) {
            this.addLead(
              {
                company,
                jobTitle: this.currentKeyword || "",
                address,
                phone,
                email,
                link: detailUrl,
                website: websiteUrl || ""
              },
              true
            );
          }
        }
      } catch (e) {
        console.error("[GMaps] Error processing company hit:", e);
      }
    }
    async scrape() {
      if (this._startOpts && this._startOpts.queueKeyword && this._startOpts.queueCity) {
        this.currentPageUrl = null;
        this.currentHitStartIndex = 0;
      }
      let { keyword, city } = this.extractKwAndCity();
      if (!keyword || !city) {
        const stored = await StorageHelper.get(["lastGmapsKw", "lastGmapsCity"]);
        if (!keyword && stored.lastGmapsKw) keyword = stored.lastGmapsKw;
        if (!city && stored.lastGmapsCity) city = stored.lastGmapsCity;
      }
      this.currentKeyword = keyword || "";
      let dasOertlicheFailed = false;
      let dasOertlicheSawHits = false;
      if (!keyword || !city) {
        const domFound = await this.scrapeGoogleMapsDom();
        if (!this._sawAnyCandidate && domFound === 0) {
          safeSendMessage({
            action: "error",
            tabId: this.tabId,
            message: "Could not detect keyword and city. Please search using the popup's Google Maps tab."
          });
          this.stop();
          return;
        }
        await this.finish();
        return;
      }
      console.log(`[GMaps] Starting background scrape for: Keyword=${keyword}, City=${city}`);
      if (!this.currentPageUrl) {
        this.currentPageUrl = `https://www.dasoertliche.de/?kw=${encodeURIComponent(
          keyword
        )}&ci=${encodeURIComponent(city)}&form_name=search_nat`;
      }
      const visitedPageUrls = /* @__PURE__ */ new Set();
      while (this.currentPageUrl && this.canContinue()) {
        if (!await this.waitIfPaused()) return;
        if (visitedPageUrls.has(this.currentPageUrl)) {
          console.log("[DasÖrtliche] Pagination reached already-visited URL, stopping.");
          break;
        }
        visitedPageUrls.add(this.currentPageUrl);
        console.log(`[DasÖrtliche] Fetching list page: ${this.currentPageUrl}`);
        const response = await chrome.runtime.sendMessage({
          action: "fetch_text",
          url: this.currentPageUrl
        });
        if (!response || !response.success) {
          console.error(`[DasÖrtliche] Failed to fetch list page:`, response ? response.error : "No response");
          dasOertlicheFailed = true;
          break;
        }
        const doc = parseHtml(response.text);
        const ortsLink = doc.querySelector('a[href*="zvo_ok=1"]');
        if (ortsLink && !doc.querySelector(".hit")) {
          const nextUrl = resolveHref(
            decodeHtmlEntities(ortsLink.getAttribute("href")),
            "https://www.dasoertliche.de"
          );
          if (!nextUrl || visitedPageUrls.has(nextUrl)) {
            break;
          }
          this.currentPageUrl = nextUrl;
          continue;
        }
        const hitsArray = Array.from(doc.querySelectorAll(".hit"));
        this.markCandidatesSeen(hitsArray.length, doc);
        if (hitsArray.length > 0) {
          dasOertlicheSawHits = true;
        }
        const hitBaseOffset = this.currentHitStartIndex;
        const pendingHits = hitsArray.slice(hitBaseOffset);
        const batchResult = await this.processBatch(pendingHits, {
          batchSize: this.BATCH_SIZE,
          adaptiveRemaining: true,
          onChunkStart: async (relativeIdx) => {
            this.currentHitStartIndex = hitBaseOffset + relativeIdx;
            if (this.isPaused) {
              await this.saveSession({}, false);
            }
          },
          worker: async (hit) => {
            await this.processHit(hit);
          }
        });
        if (batchResult.pausedOut) return;
        if (!this.canContinue()) break;
        this.currentHitStartIndex = 0;
        const nextPageLink = doc.querySelector('.paging a[title*="chsten"], .paging a[rel="next"]') || Array.from(doc.querySelectorAll(".paging a")).find(
          (a) => ["›", "»"].includes((a.textContent || "").trim())
        );
        if (nextPageLink) {
          const nextUrl = resolveHref(
            decodeHtmlEntities(nextPageLink.getAttribute("href")),
            "https://www.dasoertliche.de"
          );
          this.currentPageUrl = nextUrl && !visitedPageUrls.has(nextUrl) ? nextUrl : null;
        } else {
          this.currentPageUrl = null;
        }
        await sleep(200);
      }
      if (this.canContinue() && (dasOertlicheFailed || !dasOertlicheSawHits || this.hasGoogleMapsDom())) {
        await this.scrapeGoogleMapsDom();
      }
      await this.finish();
    }
  };
  if (typeof window !== "undefined" && typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id) {
    if (!window._gmapsScraperInstance) {
      window._gmapsScraperInstance = new GMapsScraper();
      window._gmapsScraperInstance.init();
    }
  }
})();
