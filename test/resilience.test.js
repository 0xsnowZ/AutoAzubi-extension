import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseHTML } from "linkedom";

import { PersistentLRUCache } from "../src/core/cache.js";
import { crawledDomains, crawlWebsiteForEmailWithTimeout } from "../src/core/crawler.js";
import { BaseScraper } from "../src/core/base_scraper.js";
import { decodeHttpResponseBuffer, readDecodedResponseText } from "../src/background/security.js";
import {
  parseCommaTokens,
  buildGmapsQueueItems,
  advanceQueueState,
} from "../src/background/queue.js";
import { GMapsScraper } from "../src/scrapers/gmaps.js";
import { PopupGmaps } from "../src/popup/gmaps.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.join(__dirname, "fixtures");

function loadFixture(name) {
  return fs.readFileSync(path.join(FIXTURES_DIR, name), "utf8");
}

function setupStorageMock(initial = {}) {
  const store = { ...initial };
  const changeListeners = [];
  const prevChrome = global.chrome;
  global.chrome = {
    runtime: {
      id: "resilience-test",
      sendMessage: () => Promise.resolve({ success: true }),
      onMessage: { addListener: () => {} },
      getURL: (p) => `chrome-extension://test/${p}`,
    },
    storage: {
      local: {
        get: (keys, cb) => {
          const list = Array.isArray(keys) ? keys : [keys];
          const res = {};
          for (const k of list) res[k] = store[k];
          if (typeof cb === "function") cb(res);
          return Promise.resolve(res);
        },
        set: (items, cb) => {
          const changes = {};
          for (const [k, v] of Object.entries(items)) {
            changes[k] = { oldValue: store[k], newValue: v };
            store[k] = v;
          }
          if (typeof cb === "function") cb();
          for (const fn of changeListeners) fn(changes, "local");
          return Promise.resolve();
        },
        remove: (keys, cb) => {
          for (const k of Array.isArray(keys) ? keys : [keys]) delete store[k];
          if (typeof cb === "function") cb();
          return Promise.resolve();
        },
      },
      onChanged: {
        addListener: (fn) => changeListeners.push(fn),
      },
    },
  };
  return {
    store,
    emitChange: (changes, area = "local") => changeListeners.forEach((fn) => fn(changes, area)),
    restore: () => {
      global.chrome = prevChrome;
    },
  };
}

test("Resilience - BaseScraper.processBatch bounds concurrency and enforces targetLimit", async () => {
  const mock = setupStorageMock();
  try {
    const scraper = new BaseScraper({ portalSource: "BatchTest" });
    scraper.isScraping = true;
    scraper.targetLimit = 5;

    let active = 0;
    let maxObserved = 0;
    const processed = [];

    const items = ["1", "2", "3", "4", "5", "6", "7"];
    await scraper.processBatch(items, {
      batchSize: 3,
      persistSession: false,
      worker: async (item) => {
        active++;
        if (active > maxObserved) maxObserved = active;
        await new Promise((r) => setTimeout(r, 15));
        processed.push(item);
        scraper.addLead({ company: `Co ${item}`, email: `lead${item}@firma-demo.de` }, false);
        active--;
      },
    });

    assert.equal(maxObserved, 3, "Concurrent in-flight workers should match batchSize=3");
    assert.equal(scraper.portalCount, 5, "Should stop adding leads once targetLimit=5 reached");
    assert.ok(processed.length <= 6);
  } finally {
    mock.restore();
  }
});

test("Resilience - BaseScraper syncs settings dynamically via chrome.storage.onChanged", async () => {
  const mock = setupStorageMock({ deepEmailLookup: false, autoExport: false });
  try {
    const scraper = new BaseScraper({ portalSource: "SyncTest" });
    await scraper.init();

    assert.equal(scraper.settings.deepEmailLookup, false);
    assert.equal(scraper.settings.autoExport, false);

    mock.emitChange({
      deepEmailLookup: { oldValue: false, newValue: true },
      autoExport: { oldValue: false, newValue: true },
      notifyFinish: { oldValue: true, newValue: false },
    });

    assert.equal(scraper.settings.deepEmailLookup, true);
    assert.equal(scraper.settings.autoExport, true);
    assert.equal(scraper.settings.notifyFinish, false);
  } finally {
    mock.restore();
  }
});

test("Resilience - BaseScraper detects selector drift only on populated non-empty pages", async () => {
  const mock = setupStorageMock();
  const sent = [];
  global.chrome.runtime.sendMessage = (m) => {
    sent.push(m);
    return Promise.resolve();
  };

  try {
    const scraperDrift = new BaseScraper({ portalSource: "DriftTest" });
    scraperDrift.isScraping = true;
    const redesignedDoc = parseHTML(
      "<html><body><h1>Ausbildung finden</h1><div class='new-card-layout'><a href='/x'>One</a><a href='/y'>Two</a><p>" +
        "Viele neue Ausbildungsangebote in Deutschland für das kommende Jahr entdecken." +
        "</p></div></body></html>"
    ).document;
    scraperDrift.markCandidatesSeen(0, redesignedDoc);
    await scraperDrift.finish();

    const finishDriftMsg = sent.find((m) => m.action === "finished");
    assert.equal(finishDriftMsg?.selectorDrift, true);

    sent.length = 0;
    const scraperZero = new BaseScraper({ portalSource: "ZeroTest" });
    scraperZero.isScraping = true;
    const zeroResultsDoc = parseHTML(
      "<html><body><h1>0 Ergebnisse gefunden</h1><p>Leider wurden keine passenden Ausbildungsplätze gefunden.</p><div><span>Hinweis</span><a>Neu suchen</a><a>Startseite</a></div></body></html>"
    ).document;
    scraperZero.markCandidatesSeen(0, zeroResultsDoc);
    await scraperZero.finish();

    const finishZeroMsg = sent.find((m) => m.action === "finished");
    assert.equal(finishZeroMsg?.selectorDrift, false);
  } finally {
    mock.restore();
  }
});

test("Cache - PersistentLRUCache evicts oldest entry and persists across fresh cache instances", async () => {
  const mock = setupStorageMock();
  try {
    const cacheA = new PersistentLRUCache({ storageKey: "testDomainLru", maxEntries: 2 });
    await cacheA.setAsync("alpha.de", "a@alpha.de");
    await cacheA.setAsync("beta.de", "b@beta.de");
    // Touch alpha.de so beta.de becomes least-recently-used
    assert.equal(await cacheA.getAsync("alpha.de"), "a@alpha.de");
    await cacheA.setAsync("gamma.de", "c@gamma.de");

    assert.equal(cacheA.has("beta.de"), false, "Least-recently-used domain should be evicted");
    assert.equal(cacheA.has("alpha.de"), true);
    assert.equal(cacheA.has("gamma.de"), true);

    // Fresh cache instance hydrates persisted state from chrome.storage.local
    const cacheB = new PersistentLRUCache({ storageKey: "testDomainLru", maxEntries: 2 });
    assert.equal(await cacheB.getAsync("alpha.de"), "a@alpha.de");
    assert.equal(await cacheB.getAsync("gamma.de"), "c@gamma.de");
  } finally {
    mock.restore();
  }
});

test("Crawler - crawlWebsiteForEmailWithTimeout deduplicates concurrent requests and uses persistent cache", async () => {
  const mock = setupStorageMock();
  crawledDomains.clear();
  let fetchCalls = 0;
  global.chrome.runtime.sendMessage = async (msg) => {
    fetchCalls++;
    if (msg.url.includes("impressum")) {
      return { success: true, text: '<a href="mailto:karriere@maschinen-demo.de">Mail</a>' };
    }
    return { success: true, text: '<a href="/impressum">Impressum</a>' };
  };

  try {
    const [e1, e2] = await Promise.all([
      crawlWebsiteForEmailWithTimeout("https://www.maschinen-demo.de/"),
      crawlWebsiteForEmailWithTimeout("https://maschinen-demo.de/kontakt"),
    ]);
    assert.equal(e1, "karriere@maschinen-demo.de");
    assert.equal(e2, "karriere@maschinen-demo.de");
    assert.equal(fetchCalls, 2, "In-flight concurrent crawls for same domain must share one fetch sequence");

    const e3 = await crawlWebsiteForEmailWithTimeout("https://maschinen-demo.de/");
    assert.equal(e3, "karriere@maschinen-demo.de");
    assert.equal(fetchCalls, 2, "Subsequent lookups hit persistent LRU cache without network calls");

    // Regression: timeout after finding homepage candidate preserves candidate & skips negative cache on pure timeout
    global.chrome.runtime.sendMessage = async (msg) => {
      if (msg.url.includes("impressum")) {
        await new Promise((r) => setTimeout(r, 120));
        return { success: false };
      }
      if (msg.url.includes("partial-timeout-demo.de")) {
        return { success: true, text: '<a href="mailto:info@partial-timeout-demo.de">Mail</a><a href="/impressum">Imp</a>' };
      }
      await new Promise((r) => setTimeout(r, 120));
      return { success: false };
    };
    const partialEmail = await crawlWebsiteForEmailWithTimeout("https://partial-timeout-demo.de/", 40);
    assert.equal(partialEmail, "info@partial-timeout-demo.de", "Timeout must preserve already-found homepage email");

    const pureTimeoutEmail = await crawlWebsiteForEmailWithTimeout("https://slow-empty-demo.de/", 30);
    assert.equal(pureTimeoutEmail, "");
    assert.equal(
      crawledDomains.get("slow-empty-demo.de"),
      undefined,
      "Aborted timeout without candidates must not poison negative cache"
    );

    // Regression: failed fetch (permission denied / HTTP 503) must NOT write a 24h negative cache entry
    global.chrome.runtime.sendMessage = async () => ({
      success: false,
      error: "Optional host permissions not granted. Enable Deep Email Lookup in settings.",
    });
    const permDeniedEmail = await crawlWebsiteForEmailWithTimeout("https://perm-retry-demo.de/", 200);
    assert.equal(permDeniedEmail, "");
    assert.equal(
      crawledDomains.get("perm-retry-demo.de"),
      undefined,
      "Transient fetch failure or missing permissions must not poison negative cache"
    );

    // Subsequent retry once permissions/network succeed should actually crawl and cache result
    global.chrome.runtime.sendMessage = async () => ({
      success: true,
      text: '<a href="mailto:azubi@perm-retry-demo.de">Azubi</a>',
    });
    const recoveredEmail = await crawlWebsiteForEmailWithTimeout("https://perm-retry-demo.de/", 200);
    assert.equal(recoveredEmail, "azubi@perm-retry-demo.de");
  } finally {
    crawledDomains.clear();
    mock.restore();
  }
});

test("Security - decodeHttpResponseBuffer handles Content-Type and HTML meta ISO-8859-1 charsets", async () => {
  // Encode German text "Bäckerstraße München €-free" in Latin-1 bytes
  const latin1Str = "<h1>B\u00e4ckerstra\u00dfe M\u00fcnchen</h1>";
  const bytes = Uint8Array.from(latin1Str, (ch) => ch.charCodeAt(0));

  const headerDecoded = decodeHttpResponseBuffer(bytes.buffer, "text/html; charset=ISO-8859-1");
  assert.equal(headerDecoded, "<h1>Bäckerstraße München</h1>");

  const metaHtml = '<meta charset="iso-8859-1"><p>Gr\u00fc\u00dfe aus K\u00f6ln</p>';
  const metaBytes = Uint8Array.from(metaHtml, (ch) => ch.charCodeAt(0));
  const mockRes = {
    headers: { get: () => "text/html" },
    arrayBuffer: async () => metaBytes.buffer,
  };
  const sniffDecoded = await readDecodedResponseText(mockRes);
  assert.ok(sniffDecoded.includes("Grüße aus Köln"), `Expected umlauts decoded, got: ${sniffDecoded}`);
});

test("Queue - buildGmapsQueueItems and advanceQueueState manage multi-city Cartesian queues", () => {
  assert.deepEqual(parseCommaTokens("Berlin, München, berlin ; Hamburg "), [
    "Berlin",
    "München",
    "Hamburg",
  ]);

  const queue = buildGmapsQueueItems("IT, Elektro", "Berlin, Hamburg");
  assert.equal(queue.length, 4);
  assert.equal(queue[0].keyword, "IT");
  assert.equal(queue[0].city, "Berlin");
  assert.ok(queue[0].url.includes("query=IT+in+Berlin"));
  assert.equal(queue[3].keyword, "Elektro");
  assert.equal(queue[3].city, "Hamburg");

  const step1 = advanceQueueState({ active: true, items: queue, currentIndex: 0 });
  assert.equal(step1.done, false);
  assert.equal(step1.nextIndex, 1);
  assert.equal(step1.nextItem.city, "Hamburg");

  const finalStep = advanceQueueState({ active: true, items: queue, currentIndex: 3 });
  assert.equal(finalStep.done, true);
  assert.equal(finalStep.nextState.active, false);
});

test("E2E Fixture - GMapsScraper falls back to Google Maps DOM when DasÖrtliche yields 0 hits", async () => {
  crawledDomains.clear();
  const parsed = parseHTML(loadFixture("gmaps_dom_feed.html"));
  const { document, window, DOMParser } = parsed;
  window.location = new URL("https://www.google.de/maps/search/Maschinenbau+Z%C3%BCrich/");

  // Emulate clicking the second Google Maps feed card revealing its authority website in detail panel
  const allCards = Array.from(document.querySelectorAll("a.hfpxzc"));
  allCards[1].addEventListener("click", () => {
    const slot = document.getElementById("gmaps-detail-slot");
    slot.innerHTML = `
      <h1 class="DUwDvf">Alpen CNC Technik GmbH</h1>
      <button data-item-id="address" aria-label="Adresse: Industriering 9, 8005 Zürich"></button>
      <button data-item-id="phone:tel:+41447778899" aria-label="Telefon: +41 44 777 88 99"></button>
      <a data-item-id="authority" href="https://beispiel-maschinenbau.de">Zur Webseite</a>
    `;
  });

  const prevGlobals = {
    document: global.document,
    window: global.window,
    DOMParser: global.DOMParser,
  };
  global.document = document;
  global.window = window;
  global.DOMParser = DOMParser;

  const mock = setupStorageMock();
  const routes = {
    "https://www.dasoertliche.de/?kw=Maschinenbau&ci=Z%C3%BCrich&form_name=search_nat":
      "<html><body><div class='sttrefferanz'>0 Treffer</div></body></html>",
    "https://helvetia-feinmechanik-demo.ch/":
      '<html><body><a href="/impressum">Impressum</a></body></html>',
    "https://helvetia-feinmechanik-demo.ch/impressum":
      '<html><body><a href="mailto:jobs@helvetia-feinmechanik-demo.ch">Jobs</a></body></html>',
    "https://beispiel-maschinenbau.de/": loadFixture("company_home.html"),
    "https://beispiel-maschinenbau.de/impressum": loadFixture("company_impressum.html"),
  };

  global.chrome.runtime.sendMessage = async (msg) => {
    if (msg.action === "fetch_text" || msg.action === "fetch_text_utf8") {
      if (routes[msg.url]) return { success: true, text: routes[msg.url] };
      return { success: false, error: `Unmocked URL ${msg.url}` };
    }
    return { success: true };
  };

  try {
    const scraper = new GMapsScraper();
    scraper.settings.deepEmailLookup = true;

    await scraper.start(2, true, 60);

    assert.equal(scraper.scrapedData.length, 2);
    assert.equal(scraper.scrapedData[0].company, "Helvetia Feinmechanik AG");
    assert.equal(scraper.scrapedData[0].email, "jobs@helvetia-feinmechanik-demo.ch");
    assert.equal(scraper.scrapedData[0].website, "https://helvetia-feinmechanik-demo.ch");

    assert.equal(scraper.scrapedData[1].company, "Alpen CNC Technik GmbH");
    assert.equal(scraper.scrapedData[1].email, "bewerbung@beispiel-maschinenbau.de");
    assert.equal(scraper.scrapedData[1].phone, "+41 44 777 88 99");
    assert.equal(scraper.scrapedData[1].address, "Industriering 9, 8005 Zürich");
  } finally {
    crawledDomains.clear();
    global.document = prevGlobals.document;
    global.window = prevGlobals.window;
    global.DOMParser = prevGlobals.DOMParser;
    mock.restore();
  }
});

test("E2E Queue - PopupGmaps + background/index.js + GMapsScraper run multi-city batch end-to-end", async () => {
  crawledDomains.clear();
  const popupHtml = fs.readFileSync(path.join(__dirname, "../popup.html"), "utf8");
  const parsedPopup = parseHTML(popupHtml);
  const { document: popupDoc, window: popupWin, DOMParser: PopupDOMParser } = parsedPopup;

  const prevGlobals = {
    document: global.document,
    window: global.window,
    DOMParser: global.DOMParser,
    fetch: global.fetch,
    chrome: global.chrome,
    requestAnimationFrame: global.requestAnimationFrame,
  };
  global.requestAnimationFrame = (fn) => setTimeout(fn, 0);

  const store = {
    gmapsScrapingSession: { isScraping: true, isPaused: false, currentPageUrl: "https://www.dasoertliche.de/?kw=Old&ci=Old" },
  };
  const runtimeMessageListeners = [];
  const tabUpdatedListeners = [];
  const startDispatches = [];
  const queueProgressEvents = [];
  let activeScraperMsgHandler = null;
  let currentTabUrl = "";

  const fireTabComplete = (tabId, url) => {
    currentTabUrl = url;
    // Simulate Chrome firing duplicate "complete" events for the same navigation
    for (const fn of tabUpdatedListeners) {
      fn(tabId, { status: "complete" }, { id: tabId, url });
      fn(tabId, { status: "complete" }, { id: tabId, url });
    }
  };

  const spawnFreshPageScraper = (tabId, url) => {
    const emptyMapsDoc = parseHTML("<html><body></body></html>");
    emptyMapsDoc.window.location = new URL(url);
    global.document = emptyMapsDoc.document;
    global.window = emptyMapsDoc.window;
    global.DOMParser = emptyMapsDoc.DOMParser;

    const prevOnMsg = global.chrome.runtime.onMessage;
    global.chrome.runtime.onMessage = {
      addListener: (fn) => {
        activeScraperMsgHandler = fn;
      },
    };
    const scraper = new GMapsScraper();
    scraper.attachMessageListener();
    global.chrome.runtime.onMessage = prevOnMsg;
  };

  global.fetch = async (url) => {
    const htmlRoutes = {
      "https://www.dasoertliche.de/?kw=IT&ci=Berlin&form_name=search_nat": `
        <html><body>
          <div class="hit"><a class="hitlnk_name" href="/detail/1">Berlin Cloud GmbH</a><address>Torstr. 1, 10119 Berlin</address><div class="phoneblock">030 111</div><a class="mail" href="mailto:jobs@berlin-cloud-demo.de">Mail</a></div>
        </body></html>`,
      "https://www.dasoertliche.de/?kw=IT&ci=M%C3%BCnchen&form_name=search_nat": `
        <html><body>
          <div class="hit"><a class="hitlnk_name" href="/detail/2">Bavaria Data AG</a><address>Leopoldstr. 5, 80802 München</address><div class="phoneblock">089 222</div><a class="mail" href="mailto:karriere@bavaria-data-demo.de">Mail</a></div>
        </body></html>`,
    };
    const body = htmlRoutes[url] || "<html><body><div class='sttrefferanz'>0 Treffer</div></body></html>";
    const encoder = new TextEncoder();
    const bytes = encoder.encode(body);
    return {
      ok: true,
      status: 200,
      headers: { get: () => "text/html; charset=utf-8" },
      arrayBuffer: async () => bytes.buffer,
      text: async () => body,
    };
  };

  global.chrome = {
    action: {
      setBadgeText: () => Promise.resolve(),
      setBadgeBackgroundColor: () => {},
    },
    permissions: {
      contains: (opts, cb) => cb(true),
    },
    runtime: {
      id: "queue-e2e",
      lastError: null,
      getURL: (p) => `chrome-extension://test/${p}`,
      onInstalled: { addListener: () => {} },
      onMessage: {
        addListener: (fn) => runtimeMessageListeners.push(fn),
      },
      sendMessage: (msg, cb) => {
        if (msg.action === "gmapsQueueProgress") {
          queueProgressEvents.push(msg);
          PopupGmaps.updateQueueStatus(msg);
        }
        return new Promise((resolve) => {
          let settled = false;
          let handledAsync = false;
          const sendResp = (r) => {
            if (settled) return;
            settled = true;
            if (typeof cb === "function") cb(r);
            resolve(r);
          };
          for (const listener of runtimeMessageListeners) {
            const ret = listener(msg, { tab: { id: 99, url: currentTabUrl } }, sendResp);
            if (ret === true) handledAsync = true;
          }
          if (!handledAsync && !settled) {
            settled = true;
            if (typeof cb === "function") cb(undefined);
            resolve(undefined);
          }
        });
      },
    },
    tabs: {
      onUpdated: { addListener: (fn) => tabUpdatedListeners.push(fn) },
      onRemoved: { addListener: () => {} },
      create: ({ url }, cb) => {
        spawnFreshPageScraper(99, url);
        if (cb) cb({ id: 99, url });
        setTimeout(() => fireTabComplete(99, url), 20);
      },
      update: (tabId, { url }, cb) => {
        spawnFreshPageScraper(tabId, url);
        if (cb) cb({ id: tabId, url });
        setTimeout(() => fireTabComplete(tabId, url), 20);
      },
      sendMessage: (tabId, payload, cb) => {
        if (payload.action === "start") {
          startDispatches.push(payload);
        }
        if (activeScraperMsgHandler) {
          activeScraperMsgHandler(payload, {}, (resp) => {
            if (cb) cb(resp);
          });
        }
      },
    },
    storage: {
      local: {
        get: (keys, cb) => {
          const list = Array.isArray(keys) ? keys : [keys];
          const res = {};
          for (const k of list) res[k] = store[k];
          if (typeof cb === "function") cb(res);
          return Promise.resolve(res);
        },
        set: (items, cb) => {
          Object.assign(store, items);
          if (typeof cb === "function") cb();
          return Promise.resolve();
        },
        remove: (keys, cb) => {
          for (const k of Array.isArray(keys) ? keys : [keys]) delete store[k];
          if (typeof cb === "function") cb();
          return Promise.resolve();
        },
      },
    },
  };

  try {
    // Load background orchestrator against mocked chrome API
    await import(`../src/background/index.js?t=${Date.now()}`);

    global.document = popupDoc;
    global.window = popupWin;
    global.DOMParser = PopupDOMParser;

    const kwInput = popupDoc.getElementById("gmaps-keyword");
    const cityInput = popupDoc.getElementById("gmaps-city");
    const addBtn = popupDoc.getElementById("gmaps-queue-add-btn");
    const runBtn = popupDoc.getElementById("gmaps-queue-run-btn");
    const clearBtn = popupDoc.getElementById("gmaps-queue-clear-btn");
    const queueList = popupDoc.getElementById("gmaps-queue-list");
    const queueStatus = popupDoc.getElementById("gmaps-queue-status");

    let searchCompletedCallbackCount = 0;
    PopupGmaps.init({
      keywordInput: kwInput,
      cityInput: cityInput,
      keywordDropdown: popupDoc.getElementById("gmaps-keyword-dropdown"),
      cityDropdown: popupDoc.getElementById("gmaps-city-dropdown"),
      searchBtn: popupDoc.getElementById("gmaps-search-btn"),
      queueListEl: queueList,
      queueAddBtn: addBtn,
      queueRunBtn: runBtn,
      queueClearBtn: clearBtn,
      queueStatusEl: queueStatus,
      getLimit: () => 1,
      getSettings: () => ({ notifyFinish: false, deepEmailLookup: false }),
      toastContainer: popupDoc.getElementById("toast-container"),
      getI18nString: (k) => k,
      onSearchComplete: () => {
        searchCompletedCallbackCount++;
      },
    });

    await new Promise((r) => setTimeout(r, 20));
    kwInput.value = "IT";
    cityInput.value = "Berlin, München";
    addBtn.click();
    await new Promise((r) => setTimeout(r, 20));

    assert.equal(queueList.children.length, 2, "Expected 2 chips in multi-city queue UI");
    assert.equal(runBtn.disabled, false);

    runBtn.click();

    // Wait for both cities to complete (600ms dispatch + 900ms transition + 600ms dispatch + scrape sleeps)
    const deadline = Date.now() + 8000;
    while (Date.now() < deadline) {
      if (store.gmapsBatchState && !store.gmapsBatchState.active && (store.scrapedData || []).length >= 2) {
        break;
      }
      await new Promise((r) => setTimeout(r, 50));
    }

    assert.equal(searchCompletedCallbackCount, 1);
    assert.equal(startDispatches.length, 2, "Must dispatch exactly once per city despite duplicate tabs.onUpdated");
    assert.equal(startDispatches[0].silentFinish, true, "Intermediate city must suppress finish sound/auto-export");
    assert.equal(startDispatches[0].queueCity, "Berlin");
    assert.equal(startDispatches[1].silentFinish, false, "Final city must allow finish notification");
    assert.equal(startDispatches[1].queueCity, "München");
    assert.equal(store.gmapsScrapingSession, undefined, "Stale session from before queue must be cleared");
    assert.equal(store.gmapsBatchState.active, false);
    assert.equal(runBtn.disabled, false, "Run Queue button must re-enable after batch completion");

    assert.equal(store.scrapedData.length, 2);
    assert.deepEqual(
      store.scrapedData.map((d) => d.email),
      ["jobs@berlin-cloud-demo.de", "karriere@bavaria-data-demo.de"]
    );
    assert.ok(queueProgressEvents.length >= 2);

    // Regression: fetch_text must fail cleanly on HTTP 429/403 instead of returning error HTML as success
    const prevFetch = global.fetch;
    global.fetch = async () => ({
      ok: false,
      status: 429,
      headers: { get: () => "text/html" },
      arrayBuffer: async () => new ArrayBuffer(0),
      text: async () => "Too Many Requests",
    });
    const errResp = await global.chrome.runtime.sendMessage({
      action: "fetch_text",
      url: "https://www.dasoertliche.de/?kw=IT&ci=Berlin",
    });
    global.fetch = prevFetch;
    assert.equal(errResp.success, false);
    assert.match(errResp.error, /HTTP 429/);

    // Regression: stopGmapsQueue must clear isScraping/isPaused/activeTabId even if tab content script doesn't reply
    store.isScraping = true;
    store.isPaused = true;
    store.activeTabId = 99;
    store.gmapsBatchState = { active: true, tabId: 99, currentIndex: 0, items: [{ keyword: "IT", city: "Berlin" }] };
    const prevTabSend = global.chrome.tabs.sendMessage;
    global.chrome.tabs.sendMessage = () => {};
    await global.chrome.runtime.sendMessage({ action: "stopGmapsQueue" });
    global.chrome.tabs.sendMessage = prevTabSend;
    assert.equal(store.gmapsBatchState.active, false);
    assert.equal(store.isScraping, false);
    assert.equal(store.isPaused, false);
    assert.equal(store.activeTabId, null);
  } finally {
    crawledDomains.clear();
    global.document = prevGlobals.document;
    global.window = prevGlobals.window;
    global.DOMParser = prevGlobals.DOMParser;
    global.fetch = prevGlobals.fetch;
    global.chrome = prevGlobals.chrome;
    global.requestAnimationFrame = prevGlobals.requestAnimationFrame;
  }
});

