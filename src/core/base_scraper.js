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
    this.targetLimit = 50;
    this.processedHits = 0;
    this.session = null;
    this.tabId = options.tabId || null;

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
    this.isScraping = session.isScraping || false;
    this.isPaused = session.isPaused || false;

    if (this.isScraping && !this.isPaused) {
      console.log(`[${this.portalSource}] Auto-resuming session: ${this.portalCount}/${this.targetLimit} leads.`);
      this.start(this.targetLimit, false);
    }
  }

  async start(limit = 50, reset = false, tabId = null) {
    if (tabId !== null && tabId !== undefined) {
      this.tabId = tabId;
    }
    if (this._isScrapingLoopActive) {
      this.targetLimit = limit || 50;
      this.isPaused = false;
      return;
    }

    this._isScrapingLoopActive = true;
    this.isScraping = true;
    this.isPaused = false;
    this.targetLimit = limit || 50;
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
      this.processedHits = 0;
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
      this.start(this.targetLimit, false);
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
    this.processedHits = 0;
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
      lastDisplayCount: this.portalCount,
      activePortal: this.portalSource,
      [this.sessionKey]: {
        targetLimit: this.targetLimit,
        processedHits: this.processedHits,
        isScraping: this.isScraping,
        isPaused: this.isPaused,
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
      source: this.portalSource,
      extractedAt: lead.extractedAt || new Date().toISOString(),
    };
    this.scrapedData.push(record);
    this.portalCount++;
    if (persist) {
      StorageHelper.setMultiple({
        scrapedData: this.scrapedData,
        lastDisplayCount: this.portalCount,
        activePortal: this.portalSource,
      });
    }
    safeSendMessage({
      action: "progress",
      tabId: this.tabId,
      portal: this.portalSource,
      count: this.scrapedData.length,
      portalCount: this.portalCount,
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

  async fallbackDeepEmailLookup(website, contextName = "") {
    if (!this.settings.deepEmailLookup || !website) return "";
    const prefix = contextName || this.portalSource;
    try {
      const email = await crawlWebsiteForEmailWithTimeout(website, 5000);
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
      count: this.scrapedData.length,
      portalCount: this.portalCount,
      currentTitle: title,
      ...(status ? { status } : {}),
    });
  }

  async finish(extra = {}) {
    if (this.settings.notifyFinish) {
      playAudioSafely(this.finishedSound);
    }
    this.isScraping = false;
    this.isPaused = false;
    await this.clearSession();

    const durationMs = this.startTime ? Date.now() - this.startTime : 0;
    const elapsedSec = Math.floor(durationMs / 1000);
    const elapsedMin = elapsedSec / 60;
    const minSec = `${Math.floor(elapsedSec / 60)}:${(elapsedSec % 60).toString().padStart(2, "0")}`;
    const speedStr = elapsedMin > 0.1 ? (this.portalCount / elapsedMin).toFixed(1) + "/min" : "—";

    await StorageHelper.setMultiple({
      scrapedData: this.scrapedData,
      isScraping: false,
      isPaused: false,
      activeTabId: null,
      lastDisplayCount: this.portalCount,
      finalElapsed: minSec,
      finalSpeed: speedStr,
      activePortal: this.portalSource,
    });

    const totalChecked = extra.totalChecked ?? (this.processedHits || this.portalCount);

    await BaseScraper.recordSessionHistory({
      count: this.portalCount,
      portal: this.portalSource,
      totalChecked,
      durationMs,
    });

    const autoExported = await Promise.resolve(triggerAutoExport(this.scrapedData, this.settings));
    safeSendMessage({
      action: "finished",
      tabId: this.tabId,
      portal: this.portalSource,
      count: this.scrapedData.length,
      portalCount: this.portalCount,
      totalChecked,
      autoExported: Boolean(autoExported),
      ...extra,
    });
  }

  static async recordSessionHistory({ count, portal = "Unknown", totalChecked, durationMs = 0 }) {
    const evaluated = typeof totalChecked === "number" && totalChecked >= count ? totalChecked : count;
    const result = await StorageHelper.get(["scrapingHistory", "lifetimeStats"]);
    const history = result.scrapingHistory || [];
    let stats = result.lifetimeStats;

    if (!stats || typeof stats.totalLeads !== "number") {
      stats = { totalLeads: 0, totalChecked: 0, sessionsCount: 0, portalStats: {} };
      history.forEach((s) => {
        const p = s.portal || "Unknown";
        const leads = s.leadsFound || 0;
        const checked = s.totalChecked || leads;
        stats.totalLeads += leads;
        stats.totalChecked += checked;
        stats.sessionsCount += 1;
        if (!stats.portalStats[p]) stats.portalStats[p] = { leads: 0, checked: 0 };
        stats.portalStats[p].leads += leads;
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

    history.unshift({
      id: Date.now().toString(36),
      portal,
      date: new Date().toISOString(),
      leadsFound: count,
      totalChecked: evaluated,
      durationMs: durationMs || 0,
    });
    if (history.length > 20) history.length = 20;

    await StorageHelper.setMultiple({
      scrapingHistory: history,
      lifetimeStats: stats,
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
            this.targetLimit = limit;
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
            this.start(limit, reset, request.tabId);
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
                lastDisplayCount: this.portalCount,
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
                lastDisplayCount: this.portalCount,
                activePortal: this.portalSource,
              });
            }
            const total = await Promise.resolve(this.countResults());
            this.portalCount = (this.scrapedData || []).filter((d) => d.source === this.portalSource).length;
            sendResponse({
              total,
              scrapedCount: this.portalCount,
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

