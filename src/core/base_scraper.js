/**
 * base_scraper.js — Unified BaseScraper class shared across all portal content scripts.
 */
import { sleep } from "./dom.js";
import { StorageHelper } from "./storage.js";
import {
  safeSendMessage,
  playAudioSafely,
  createScraperMessageHandler,
  triggerAutoExport,
} from "./messaging.js";
import { crawlWebsiteForEmailWithTimeout } from "./crawler.js";

export class BaseScraper {
  constructor(options = {}) {
    this.portalSource = options.portalSource || "Unknown";
    this.sessionKey =
      options.sessionKey || `${this.portalSource.toLowerCase().replace(/[^a-z]/g, "")}ScrapingSession`;

    this.isScraping = false;
    this.isPaused = false;
    this._isScrapingLoopActive = false;
    this.scrapedData = [];
    this._seenEmails = new Set();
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

    this.finishedSound =
      typeof Audio !== "undefined" && typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getURL
        ? new Audio(chrome.runtime.getURL("finished.mp3"))
        : null;

    this.settings = {
      notifyCaptcha: false,
      notifyFinish: true,
      autoExport: false,
      deepEmailLookup: false,
    };
  }

  async init() {
    const keys = [
      "scrapedData",
      this.sessionKey,
      "notifyCaptcha",
      "notifyFinish",
      "autoExport",
      "deepEmailLookup",
    ];

    const result = await StorageHelper.get(keys);
    if (result.scrapedData) {
      this.scrapedData = result.scrapedData;
      this.portalCount = this.scrapedData.filter((d) => d.source === this.portalSource).length;
      this._seenEmails = new Set(
        this.scrapedData
          .filter((d) => d && d.email)
          .map((d) => String(d.email).trim().toLowerCase())
      );
    }

    if (result.notifyCaptcha !== undefined) this.settings.notifyCaptcha = result.notifyCaptcha === true;
    if (result.notifyFinish !== undefined) this.settings.notifyFinish = result.notifyFinish !== false;
    if (result.autoExport !== undefined) this.settings.autoExport = result.autoExport === true;
    if (result.deepEmailLookup !== undefined) this.settings.deepEmailLookup = result.deepEmailLookup === true;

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
      ...(this._startOpts || {}),
      perRunLimit: Boolean(session.perRunLimit),
      queueSessionId: session.queueSessionId || this._startOpts?.queueSessionId || "",
    };

    if (this.isScraping && !this.isPaused) {
      console.log(`[${this.portalSource}] Auto-resuming session: ${this.portalCount}/${this.targetLimit} leads.`);
      this.start(this.targetLimit, false, null, { ...this._startOpts, _isResuming: true });
    }
  }

  async start(limit = 50, reset = false, tabId = null, startOpts = {}) {
    if (tabId !== null && tabId !== undefined) {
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
        this.targetLimit = (this.portalCount - this.runCount) + nextRunLimit;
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
      this.runLimit = startOpts.perRunLimit ? (limit || 50) : null;
    }
    this.startTime = Date.now();
    await StorageHelper.setMultiple({
      isScraping: true,
      isPaused: false,
      activeTabId: this.tabId,
      scrapeStartTime: this.startTime,
      activePortal: this.portalSource,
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
        this.scrapedData
          .filter((d) => d && d.email)
          .map((d) => String(d.email).trim().toLowerCase())
      );
      this.portalCount = this.scrapedData.filter((d) => d.source === this.portalSource).length;
      this._sawAnyCandidate = this.portalCount > 0;
      if (!isResuming && startOpts.perRunLimit) {
        this.runLimit = limit || 50;
        this.targetLimit = this.portalCount + this.runLimit;
      }
      await StorageHelper.setMultiple({
        lastDisplayCount: startOpts.perRunLimit ? this.runCount : this.portalCount,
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
      this.start(this.targetLimit, false, null, { ...(this._startOpts || {}), _isResuming: true });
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
      activeTabId: null,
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
        ...extra,
      },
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
      extractedAt: lead.extractedAt || new Date().toISOString(),
    };
    this.scrapedData.push(record);
    this.portalCount++;
    this.runCount++;
    if (persist) {
      StorageHelper.setMultiple({
        scrapedData: this.scrapedData,
        lastDisplayCount: this._startOpts?.perRunLimit ? this.runCount : this.portalCount,
        activePortal: this.portalSource,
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
      currentTitle: lead.company ? `✓ ${lead.company}` : "Lead found",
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
    return (
      /\b0\s*(?:ergebnisse|treffer|anzeigen|angebote|ausbildungspl[äa]tze|stellen|results)\b/i.test(text) ||
      /\bkeine\s+(?:passenden\s+)?(?:ergebnisse|treffer|angebote|stellen|ausbildungspl[äa]tze)\b/i.test(text) ||
      /leider\s+(?:keine|wurden\s+keine)\s+(?:ergebnisse|treffer|angebote|stellen)/i.test(text)
    );
  }

  /**
   * Process items in bounded concurrent batches with pause/limit guards and jitter.
   */
  async processBatch(
    items,
    {
      batchSize = 3,
      adaptiveRemaining = false,
      isSeen = null,
      markSeen = null,
      worker,
      jitterRangeMs = null,
      persistSession = true,
      onChunkStart = null,
    } = {}
  ) {
    const queue = Array.isArray(items)
      ? isSeen
        ? items.filter((item) => !isSeen(item))
        : items
      : [];
    let processedCount = 0;

    for (let i = 0; i < queue.length; ) {
      if (!this.canContinue()) break;
      if (onChunkStart) await onChunkStart(i, queue);
      if (!(await this.waitIfPaused())) {
        return { processedCount, pausedOut: true };
      }

      const remaining = Math.max(this.targetLimit - this.portalCount, 1);
      const effectiveSize =
        adaptiveRemaining && remaining <= batchSize ? 1 : Math.min(batchSize, remaining);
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
        const [minMs, maxMs] = Array.isArray(jitterRangeMs)
          ? jitterRangeMs
          : [jitterRangeMs, jitterRangeMs];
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
    if (
      this._storageListenerAttached ||
      typeof chrome === "undefined" ||
      !chrome.storage ||
      !chrome.storage.onChanged ||
      typeof chrome.storage.onChanged.addListener !== "function"
    ) {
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
      if (
        syncEvent &&
        syncEvent.action === "remove" &&
        Array.isArray(syncEvent.keys) &&
        syncEvent.keys.length > 0 &&
        syncEvent.nonce !== this._lastSyncNonce
      ) {
        this._lastSyncNonce = syncEvent.nonce;
        const removeSet = new Set(syncEvent.keys);
        let removedFromCurrentRun = 0;
        this.scrapedData = this.scrapedData.filter((d) => {
          if (!d) return false;
          if (removeSet.has(BaseScraper._leadKey(d))) {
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
            this.targetLimit = (this.portalCount - this.runCount) + this.runLimit;
          }
        }
        return;
      }

      if (
        this.isScraping &&
        changes.isScraping?.newValue === false &&
        changes.scrapedData &&
        Array.isArray(changes.scrapedData.newValue) &&
        changes.scrapedData.newValue.length === 0
      ) {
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
        const canSync =
          (!this._isScrapingLoopActive || (this.isPaused && nextList.length === 0)) &&
          nextList.length !== this.scrapedData.length;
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

  async fallbackDeepEmailLookup(website, contextName = "", timeoutMs = 5000) {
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
      ...(status ? { status } : {}),
    });
  }

  async finish(extra = {}) {
    const { doc: extraDoc, silent, ...restExtra } = extra;
    const isSilent = silent !== undefined ? Boolean(silent) : this._silentFinish;
    this._silentFinish = false;
    const docForDrift = extraDoc || this._lastPageDoc || (typeof document !== "undefined" ? document : null);
    const hasDocStructure = Boolean(
      docForDrift &&
        ((docForDrift.body?.textContent || "").trim().length > 80 ||
          (typeof docForDrift.querySelectorAll === "function" &&
            docForDrift.querySelectorAll("a, article, li, section, h1, h2").length >= 3))
    );
    const selectorDrift =
      restExtra.selectorDrift !== undefined
        ? Boolean(restExtra.selectorDrift)
        : Boolean(
            !this._sawAnyCandidate &&
              this.portalCount === 0 &&
              this.processedHits === 0 &&
              hasDocStructure &&
              !this.hasExplicitZeroResults(docForDrift)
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
    const elapsedSec = Math.floor(durationMs / 1000);
    const elapsedMin = durationMs / 60000;
    const minSec = `${Math.floor(elapsedSec / 60)}:${(elapsedSec % 60).toString().padStart(2, "0")}`;
    const displayCount = this._startOpts?.perRunLimit ? this.runCount : this.portalCount;
    const speedCount = this.runCount || (this.sessionId ? 0 : displayCount);
    const speedStr = durationMs >= 2000 && elapsedMin > 0 ? (speedCount / elapsedMin).toFixed(1) + "/min" : "—";

    await StorageHelper.setMultiple({
      scrapedData: this.scrapedData,
      isScraping: false,
      isPaused: false,
      activeTabId: null,
      lastDisplayCount: displayCount,
      finalElapsed: minSec,
      finalSpeed: speedStr,
      activePortal: this.portalSource,
    });

    const totalChecked = restExtra.totalChecked ?? (this.processedHits || displayCount);

    if (!isSilent) {
      const sessionLeads = this.scrapedData.filter(
        (d) => d && (this.sessionId ? d.sessionId === this.sessionId : d.source === this.portalSource)
      );
      const snapshotLeads = this.sessionId
        ? sessionLeads
        : this.scrapedData.filter((d) => d && d.source === this.portalSource);
      const historyCount = this.sessionId ? sessionLeads.length : this.portalCount;

      await BaseScraper.recordSessionHistory({
        id: this.sessionId || undefined,
        count: historyCount,
        portal: this.portalSource,
        totalChecked,
        durationMs,
        leads: snapshotLeads,
      });
    }

    const autoExported = isSilent
      ? false
      : await Promise.resolve(triggerAutoExport(this.scrapedData, this.settings));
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
      ...restExtra,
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
      date: new Date().toISOString(),
      leadsFound: count,
      totalChecked: evaluated,
      durationMs: durationMs || 0,
    });
    if (history.length > 20) history.length = 20;

    const rawDatasets =
      result.sessionDatasets && typeof result.sessionDatasets === "object" ? { ...result.sessionDatasets } : {};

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
        extractedAt: l.extractedAt || "",
      }));
    }

    // Retain snapshots matching recent history entries and cap total size under ~2 MB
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
      sessionDatasets: rawDatasets,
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
              this.targetLimit = (this.portalCount - this.runCount) + nextRunLimit;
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
              queueSessionId: request.queueSessionId || "",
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
                activePortal: this.portalSource,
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
                activePortal: this.portalSource,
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
              isPaused: this.isPaused,
            });
          },
          countResults: async (request, sendResponse) => {
            const total = await Promise.resolve(this.countResults());
            sendResponse({ total });
          },
        }
      )
    );
  }
}

