const test = require("node:test");
const assert = require("node:assert/strict");
const utils = require("../utils.js");

test("Utils - decodeHtmlEntities handles standard and German umlauts", () => {
  assert.equal(utils.decodeHtmlEntities("&amp;"), "&");
  assert.equal(utils.decodeHtmlEntities("&quot;Hello&quot;"), '"Hello"');
  assert.equal(utils.decodeHtmlEntities("&#39;test&#39;"), "'test'");
  assert.equal(utils.decodeHtmlEntities("&auml;&ouml;&uuml;&szlig;"), "äöüß");
  assert.equal(utils.decodeHtmlEntities("&#109;"), "m");
  assert.equal(utils.decodeHtmlEntities("&#x6d;"), "m");
  assert.equal(utils.decodeHtmlEntities(""), "");
  assert.equal(utils.decodeHtmlEntities(null), "");
});

test("Utils - isDuplicateEmail detects duplicates case-insensitively with Array and Set", () => {
  const list = [
    { email: "bewerbung@corp.de" },
    { email: "info@firma.com" },
  ];

  assert.equal(utils.isDuplicateEmail(list, "bewerbung@corp.de"), true);
  assert.equal(utils.isDuplicateEmail(list, "BEWERBUNG@CORP.DE"), true);
  assert.equal(utils.isDuplicateEmail(list, "  info@firma.com  "), true);
  assert.equal(utils.isDuplicateEmail(list, "other@corp.de"), false);
  assert.equal(utils.isDuplicateEmail(list, ""), false);
  assert.equal(utils.isDuplicateEmail(null, "info@firma.com"), false);

  // Set-based lookup
  const set = new Set(["bewerbung@corp.de", "info@firma.com"]);
  assert.equal(utils.isDuplicateEmail(set, "bewerbung@corp.de"), true);
  assert.equal(utils.isDuplicateEmail(set, "BEWERBUNG@CORP.DE"), true);
  assert.equal(utils.isDuplicateEmail(set, "other@corp.de"), false);
});

test("Utils - BaseScraper maintains O(1) _seenEmails Set", () => {
  const scraper = new utils.BaseScraper({ portalSource: "TestPortal" });
  assert.ok(scraper._seenEmails instanceof Set);

  const lead1 = { company: "Company A", email: "lead1@test.de" };
  const lead2 = { company: "Company B", email: "LEAD1@TEST.DE" }; // duplicate
  const lead3 = { company: "Company C", email: "lead3@test.de" };

  const added1 = scraper.addLead(lead1, false);
  assert.equal(added1, true);
  assert.equal(scraper.scrapedData.length, 1);
  assert.equal(scraper._seenEmails.has("lead1@test.de"), true);

  const added2 = scraper.addLead(lead2, false);
  assert.equal(added2, false, "Duplicate email should be rejected in O(1)");
  assert.equal(scraper.scrapedData.length, 1);

  const added3 = scraper.addLead(lead3, false);
  assert.equal(added3, true);
  assert.equal(scraper.scrapedData.length, 2);

  // Test reset clears the Set
  scraper.reset();
  assert.equal(scraper.scrapedData.length, 0);
  assert.equal(scraper._seenEmails.size, 0);
  assert.equal(scraper._seenEmails.has("lead1@test.de"), false);
});

test("Utils - BaseScraper.recordSessionHistory updates history and lifetimeStats atomically", async () => {
  let stored = {};
  global.chrome = {
    storage: {
      local: {
        get: (keys, cb) => {
          const res = {};
          keys.forEach((k) => { res[k] = stored[k]; });
          return cb ? cb(res) : Promise.resolve(res);
        },
        set: (items, cb) => {
          Object.assign(stored, items);
          return cb ? cb() : Promise.resolve();
        },
        remove: (keys, cb) => {
          (Array.isArray(keys) ? keys : [keys]).forEach((k) => delete stored[k]);
          return cb ? cb() : Promise.resolve();
        },
      },
    },
    runtime: {
      sendMessage: () => Promise.resolve(),
    },
  };

  await utils.BaseScraper.recordSessionHistory({
    count: 25,
    portal: "Ausbildung.de",
    totalChecked: 30,
    durationMs: 45000,
  });

  assert.equal(stored.scrapingHistory.length, 1);
  assert.equal(stored.scrapingHistory[0].leadsFound, 25);
  assert.equal(stored.scrapingHistory[0].portal, "Ausbildung.de");
  assert.equal(stored.lifetimeStats.totalLeads, 25);
  assert.equal(stored.lifetimeStats.totalChecked, 30);
  assert.equal(stored.lifetimeStats.sessionsCount, 1);
  assert.equal(stored.lifetimeStats.portalStats["Ausbildung.de"].leads, 25);

  // Second session from another portal
  await utils.BaseScraper.recordSessionHistory({
    count: 10,
    portal: "Arbeitsagentur",
    totalChecked: 12,
    durationMs: 20000,
  });

  assert.equal(stored.scrapingHistory.length, 2);
  assert.equal(stored.lifetimeStats.totalLeads, 35);
  assert.equal(stored.lifetimeStats.totalChecked, 42);
  assert.equal(stored.lifetimeStats.sessionsCount, 2);
  assert.equal(stored.lifetimeStats.portalStats["Arbeitsagentur"].leads, 10);
});

test("Utils - BaseScraper.start synchronously sets _isScrapingLoopActive", async () => {
  const scraper = new utils.BaseScraper({ portalSource: "TestPortal" });
  let loopStarted = false;
  scraper.scrape = async () => {
    loopStarted = true;
  };

  const startPromise = scraper.start(10, false);
  // Verify flag is set immediately and synchronously before await finishes
  assert.equal(scraper._isScrapingLoopActive, true);
  await startPromise;
  assert.equal(loopStarted, true);
  assert.equal(scraper._isScrapingLoopActive, false);
});

test("Utils - BaseScraper.initMessageListener getData and getInitialInfo preserve in-memory leads against stale storage", async () => {
  const scraper = new utils.BaseScraper({ portalSource: "TestPortal" });
  scraper.scrapedData = [
    { email: "a@test.de", company: "A", source: "TestPortal" },
    { email: "b@test.de", company: "B", source: "TestPortal" },
    { email: "c@test.de", company: "C", source: "TestPortal" },
  ];
  scraper.portalCount = 3;

  // Stale storage only has 1 lead
  global.chrome.storage.local.get = (keys, cb) => {
    cb({ scrapedData: [{ email: "a@test.de", company: "A", source: "TestPortal" }] });
  };
  let storedPayload = null;
  global.chrome.storage.local.set = (obj, cb) => {
    storedPayload = obj;
    if (cb) cb();
  };

  // Trigger getInitialInfo
  let initialInfoResp = null;
  let messageHandler = null;
  global.chrome = global.chrome || {};
  global.chrome.runtime = global.chrome.runtime || {};
  global.chrome.runtime.onMessage = { addListener: (fn) => { messageHandler = fn; } };
  scraper.attachMessageListener();
  await messageHandler({ action: "getInitialInfo" }, {}, (res) => { initialInfoResp = res; });

  // Must retain all 3 leads, NOT shrink to 1
  assert.equal(scraper.scrapedData.length, 3);
  assert.equal(scraper.portalCount, 3);
  assert.equal(initialInfoResp.scrapedCount, 3);
  assert.equal(storedPayload.lastDisplayCount, 3);

  // Trigger getData
  let dataResp = null;
  await messageHandler({ action: "getData" }, {}, (res) => { dataResp = res; });
  assert.equal(dataResp.data.length, 3);
  assert.equal(scraper.scrapedData.length, 3);
});

test("Utils - BaseScraper.start records activeTabId and stop clears activeTabId", async () => {
  const scraper = new utils.BaseScraper({ portalSource: "TestPortal" });
  let savedStorage = {};
  global.chrome.storage.local.get = (keys, cb) => cb(savedStorage);
  global.chrome.storage.local.set = (obj, cb) => {
    savedStorage = { ...savedStorage, ...obj };
    if (cb) cb();
  };

  scraper.scrape = async () => {};

  // Start with tabId 101
  await scraper.start(25, false, 101);
  assert.equal(scraper.tabId, 101);
  assert.equal(savedStorage.isScraping, true);
  assert.equal(savedStorage.activeTabId, 101);
  assert.equal(savedStorage.activePortal, "TestPortal");

  // Stop clears activeTabId and isScraping
  scraper.stop();
  assert.equal(savedStorage.isScraping, false);
  assert.equal(savedStorage.activeTabId, null);
});

test("Utils - extractEmailFromHtml handles data-email words safely and filters portal noise", () => {
  // Strategy 4 must not mangle 'at' or 'dot' inside normal email words
  assert.equal(
    utils.extractEmailFromHtml('<span data-email="beratung@stadt.de">Mail</span>'),
    "beratung@stadt.de"
  );
  assert.equal(
    utils.extractEmailFromHtml('<span data-email="contact@autohaus-dotcom.de">Mail</span>'),
    "contact@autohaus-dotcom.de"
  );
  assert.equal(
    utils.extractEmailFromHtml('<span data-mail="info at firma dot de">Mail</span>'),
    "info@firma.de"
  );
  assert.equal(
    utils.extractEmailFromHtml('<span data-email="info [at] firma [dot] de">Mail</span>'),
    "info@firma.de"
  );

  // Strategy 9 skips HTML comments, noreply, example.com, and current portal host footer addresses
  const htmlWithNoise = `
    <!-- hidden noreply@company.de -->
    <footer>Support: service@ausbildung.de | noreply@ausbildung.de | test@example.com</footer>
    <div>Bewerbung: karriere@handwerk-berlin.de</div>
  `;
  assert.equal(
    utils.extractEmailFromHtml(htmlWithNoise, "ausbildung.de"),
    "karriere@handwerk-berlin.de"
  );
  assert.equal(
    utils.extractEmailFromHtml('<footer>service@ausbildung.de</footer>', "ausbildung.de"),
    ""
  );
});

test("Utils - BaseScraper clears/rebuilds _seenEmails on start and includes tabId in broadcasts", async () => {
  let savedStorage = {
    scrapedData: [{ company: "Old", email: "old@test.de", source: "TestPortal" }],
  };
  const sentMessages = [];
  global.chrome = {
    storage: {
      local: {
        get: (keys, cb) => cb(savedStorage),
        set: (obj, cb) => {
          savedStorage = { ...savedStorage, ...obj };
          if (cb) cb();
        },
        remove: (keys, cb) => {
          (Array.isArray(keys) ? keys : [keys]).forEach((k) => delete savedStorage[k]);
          if (cb) cb();
        },
      },
    },
    runtime: {
      sendMessage: (msg) => {
        sentMessages.push(msg);
        return Promise.resolve();
      },
    },
  };

  const scraper = new utils.BaseScraper({ portalSource: "TestPortal" });
  scraper.scrape = async () => {
    scraper.sendProgress("Checking...");
    await scraper.finish({ totalChecked: 12 });
  };

  // Start without reset: rebuilds _seenEmails from stored scrapedData
  await scraper.start(10, false, 77);
  assert.equal(scraper._seenEmails.has("old@test.de"), true);
  assert.equal(sentMessages.find((m) => m.action === "progress")?.tabId, 77);
  assert.equal(savedStorage.scrapingHistory[0].totalChecked, 12);

  // Start with reset: clears _seenEmails
  scraper.scrape = async () => {};
  await scraper.start(10, true, 77);
  assert.equal(scraper._seenEmails.size, 0);
});

