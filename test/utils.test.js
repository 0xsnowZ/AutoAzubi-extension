import test from "node:test";
import assert from "node:assert/strict";
import { decodeHtmlEntities } from "../src/core/dom.js";
import { isDuplicateEmail, extractEmailFromHtml } from "../src/core/email.js";
import { BaseScraper } from "../src/core/base_scraper.js";

test("Utils - decodeHtmlEntities handles standard and German umlauts", () => {
  assert.equal(decodeHtmlEntities("&amp;"), "&");
  assert.equal(decodeHtmlEntities("&quot;Hello&quot;"), '"Hello"');
  assert.equal(decodeHtmlEntities("&#39;test&#39;"), "'test'");
  assert.equal(decodeHtmlEntities("&auml;&ouml;&uuml;&szlig;"), "äöüß");
  assert.equal(decodeHtmlEntities("&#109;"), "m");
  assert.equal(decodeHtmlEntities("&#x6d;"), "m");
  assert.equal(decodeHtmlEntities(""), "");
  assert.equal(decodeHtmlEntities(null), "");
});

test("Utils - isDuplicateEmail detects duplicates case-insensitively with Array and Set", () => {
  const list = [
    { email: "bewerbung@corp.de" },
    { email: "info@firma.com" },
  ];

  assert.equal(isDuplicateEmail(list, "bewerbung@corp.de"), true);
  assert.equal(isDuplicateEmail(list, "BEWERBUNG@CORP.DE"), true);
  assert.equal(isDuplicateEmail(list, "  info@firma.com  "), true);
  assert.equal(isDuplicateEmail(list, "other@corp.de"), false);
  assert.equal(isDuplicateEmail(list, ""), false);
  assert.equal(isDuplicateEmail(null, "info@firma.com"), false);

  const set = new Set(["bewerbung@corp.de", "info@firma.com"]);
  assert.equal(isDuplicateEmail(set, "bewerbung@corp.de"), true);
  assert.equal(isDuplicateEmail(set, "BEWERBUNG@CORP.DE"), true);
  assert.equal(isDuplicateEmail(set, "other@corp.de"), false);
});

test("Utils - BaseScraper maintains O(1) _seenEmails Set", () => {
  const scraper = new BaseScraper({ portalSource: "TestPortal" });
  assert.ok(scraper._seenEmails instanceof Set);

  const lead1 = { company: "Company A", email: "lead1@test.de" };
  const lead2 = { company: "Company B", email: "LEAD1@TEST.DE" };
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
      onMessage: { addListener: () => {} },
    },
  };

  await BaseScraper.recordSessionHistory({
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

  await BaseScraper.recordSessionHistory({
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
  const scraper = new BaseScraper({ portalSource: "TestPortal" });
  let loopStarted = false;
  scraper.scrape = async () => {
    loopStarted = true;
  };

  const startPromise = scraper.start(10, false);
  assert.equal(scraper._isScrapingLoopActive, true);
  await startPromise;
  assert.equal(loopStarted, true);
  assert.equal(scraper._isScrapingLoopActive, false);
});

test("Utils - BaseScraper message listener getData and getInitialInfo preserve in-memory leads against stale storage", async () => {
  const scraper = new BaseScraper({ portalSource: "TestPortal" });
  scraper.scrapedData = [
    { email: "a@test.de", company: "A", source: "TestPortal" },
    { email: "b@test.de", company: "B", source: "TestPortal" },
    { email: "c@test.de", company: "C", source: "TestPortal" },
  ];
  scraper.portalCount = 3;

  global.chrome.storage.local.get = (keys, cb) => {
    cb({ scrapedData: [{ email: "a@test.de", company: "A", source: "TestPortal" }] });
  };
  let storedPayload = null;
  global.chrome.storage.local.set = (obj, cb) => {
    storedPayload = obj;
    if (cb) cb();
  };

  let initialInfoResp = null;
  let messageHandler = null;
  global.chrome = global.chrome || {};
  global.chrome.runtime = global.chrome.runtime || {};
  global.chrome.runtime.onMessage = { addListener: (fn) => { messageHandler = fn; } };
  scraper.attachMessageListener();
  await messageHandler({ action: "getInitialInfo" }, {}, (res) => { initialInfoResp = res; });

  assert.equal(scraper.scrapedData.length, 3);
  assert.equal(scraper.portalCount, 3);
  assert.equal(initialInfoResp.scrapedCount, 3);
  assert.equal(storedPayload.lastDisplayCount, 3);

  let dataResp = null;
  await messageHandler({ action: "getData" }, {}, (res) => { dataResp = res; });
  assert.equal(dataResp.data.length, 3);
  assert.equal(scraper.scrapedData.length, 3);
});

test("Utils - BaseScraper.start records activeTabId and stop clears activeTabId", async () => {
  const scraper = new BaseScraper({ portalSource: "TestPortal" });
  let savedStorage = {};
  global.chrome.storage.local.get = (keys, cb) => cb(savedStorage);
  global.chrome.storage.local.set = (obj, cb) => {
    savedStorage = { ...savedStorage, ...obj };
    if (cb) cb();
  };

  scraper.scrape = async () => {};

  await scraper.start(25, false, 101);
  assert.equal(scraper.tabId, 101);
  assert.equal(savedStorage.isScraping, true);
  assert.equal(savedStorage.activeTabId, 101);
  assert.equal(savedStorage.activePortal, "TestPortal");

  scraper.stop();
  assert.equal(savedStorage.isScraping, false);
  assert.equal(savedStorage.activeTabId, null);
});

test("Utils - extractEmailFromHtml handles data-email words safely and filters portal noise", () => {
  assert.equal(
    extractEmailFromHtml('<span data-email="beratung@stadt.de">Mail</span>'),
    "beratung@stadt.de"
  );
  assert.equal(
    extractEmailFromHtml('<span data-email="contact@autohaus-dotcom.de">Mail</span>'),
    "contact@autohaus-dotcom.de"
  );
  assert.equal(
    extractEmailFromHtml('<span data-mail="info at firma dot de">Mail</span>'),
    "info@firma.de"
  );
  assert.equal(
    extractEmailFromHtml('<span data-email="info [at] firma [dot] de">Mail</span>'),
    "info@firma.de"
  );

  const htmlWithNoise = `
    <!-- hidden noreply@company.de -->
    <footer>Support: service@ausbildung.de | noreply@ausbildung.de | test@example.com</footer>
    <div>Bewerbung: karriere@handwerk-berlin.de</div>
  `;
  assert.equal(
    extractEmailFromHtml(htmlWithNoise, "ausbildung.de"),
    "karriere@handwerk-berlin.de"
  );
  assert.equal(
    extractEmailFromHtml('<footer>service@ausbildung.de</footer>', "ausbildung.de"),
    ""
  );
  assert.equal(
    extractEmailFromHtml('<a href="mailto:info@ausbildung.de">Mail</a><a href="mailto:kontakt@meinpraktikum.de">MP</a>'),
    "",
    "Portal noise domains must be rejected even when currentHost is omitted (e.g. deep crawl)"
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

  const scraper = new BaseScraper({ portalSource: "TestPortal" });
  scraper.scrape = async () => {
    scraper.sendProgress("Checking...");
    await scraper.finish({ totalChecked: 12 });
  };

  await scraper.start(10, false, 77);
  assert.equal(scraper._seenEmails.has("old@test.de"), true);
  assert.equal(sentMessages.find((m) => m.action === "progress")?.tabId, 77);
  assert.equal(savedStorage.scrapingHistory[0].totalChecked, 12);

  scraper.scrape = async () => {};
  await scraper.start(10, true, 77);
  assert.equal(scraper._seenEmails.size, 0);
});

test("Utils - BaseScraper perRunLimit extracts additional leads beyond existing portalCount", async () => {
  let savedStorage = {
    scrapedData: [
      { company: "Prev1", email: "prev1@test.de", source: "TestPortal", sessionId: "old-s" },
      { company: "Prev2", email: "prev2@test.de", source: "TestPortal", sessionId: "old-s" },
    ],
  };
  const sentMessages = [];
  global.chrome = {
    storage: {
      local: {
        get: (keys, cb) => {
          const list = Array.isArray(keys) ? keys : [keys];
          const res = {};
          list.forEach((k) => { res[k] = savedStorage[k]; });
          if (cb) cb(res);
          return Promise.resolve(res);
        },
        set: (obj, cb) => {
          Object.assign(savedStorage, obj);
          if (cb) cb();
          return Promise.resolve();
        },
        remove: (keys, cb) => {
          (Array.isArray(keys) ? keys : [keys]).forEach((k) => delete savedStorage[k]);
          if (cb) cb();
          return Promise.resolve();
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

  const scraper = new BaseScraper({ portalSource: "TestPortal" });
  scraper.scrape = async () => {
    assert.equal(scraper.addLead({ company: "New1", email: "new1@test.de" }, false), true);
    assert.equal(scraper.addLead({ company: "New2", email: "new2@test.de" }, false), true);
    assert.equal(scraper.addLead({ company: "New3", email: "new3@test.de" }, false), false);
    await scraper.finish({ totalChecked: 3 });
  };

  await scraper.start(2, false, 88, { perRunLimit: true });

  assert.equal(scraper.portalCount, 4);
  assert.equal(scraper.runCount, 2);
  assert.equal(scraper.runLimit, 2);
  assert.equal(savedStorage.lastDisplayCount, 2);
  assert.equal(savedStorage.scrapingHistory[0].leadsFound, 2);
  const finishMsg = sentMessages.find((m) => m.action === "finished");
  assert.equal(finishMsg.runCount, 2);
  assert.equal(finishMsg.runLimit, 2);
});

test("Utils - BaseScraper sendProgress emits runCount and runLimit monotonically across pause/resume", async () => {
  const savedStorage = {
    scrapedData: [
      { company: "Prev1", email: "prev1@test.de", source: "TestPortal", sessionId: "old-s" },
      { company: "Prev2", email: "prev2@test.de", source: "TestPortal", sessionId: "old-s" },
    ],
  };
  const sentMessages = [];
  global.chrome = {
    storage: {
      local: {
        get: (keys, cb) => {
          const list = Array.isArray(keys) ? keys : [keys];
          const res = {};
          list.forEach((k) => { res[k] = savedStorage[k]; });
          if (cb) cb(res);
          return Promise.resolve(res);
        },
        set: (obj, cb) => {
          Object.assign(savedStorage, obj);
          if (cb) cb();
          return Promise.resolve();
        },
        remove: (keys, cb) => {
          (Array.isArray(keys) ? keys : [keys]).forEach((k) => delete savedStorage[k]);
          if (cb) cb();
          return Promise.resolve();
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

  const scraper = new BaseScraper({ portalSource: "TestPortal" });
  scraper.scrape = async () => {
    scraper.sendProgress("Loading page 1...");
    assert.equal(scraper.addLead({ company: "New1", email: "new1@test.de" }, false), true);
    scraper.sendProgress("Job 2 · Page 1");
    await scraper.pause();
    scraper.resume();
    scraper.sendProgress("Loading page 2...");
    assert.equal(scraper.addLead({ company: "New2", email: "new2@test.de" }, false), true);
    await scraper.finish({ totalChecked: 4 });
  };

  await scraper.start(2, false, 99, { perRunLimit: true });

  const progressMsgs = sentMessages.filter((m) => m.action === "progress");
  assert.equal(progressMsgs.length, 5);
  assert.deepEqual(
    progressMsgs.map((m) => ({ portal: m.portal, runCount: m.runCount, runLimit: m.runLimit, portalCount: m.portalCount })),
    [
      { portal: "TestPortal", runCount: 0, runLimit: 2, portalCount: 2 },
      { portal: "TestPortal", runCount: 1, runLimit: 2, portalCount: 3 },
      { portal: "TestPortal", runCount: 1, runLimit: 2, portalCount: 3 },
      { portal: "TestPortal", runCount: 1, runLimit: 2, portalCount: 3 },
      { portal: "TestPortal", runCount: 2, runLimit: 2, portalCount: 4 },
    ]
  );
});

test("Utils - BaseScraper continuation (perRunLimit false) continues portalCount and avoids double-counting history", async () => {
  const savedStorage = {
    scrapedData: [
      { company: "Prev1", email: "prev1@test.de", source: "TestPortal", sessionId: "old-s" },
      { company: "Prev2", email: "prev2@test.de", source: "TestPortal", sessionId: "old-s" },
    ],
    scrapingHistory: [{ id: "old-s", portal: "TestPortal", leadsFound: 2, totalChecked: 2, durationMs: 5000 }],
    lifetimeStats: { totalLeads: 2, totalChecked: 2, sessionsCount: 1, portalStats: { TestPortal: { leads: 2, checked: 2 } } },
  };
  const sentMessages = [];
  global.chrome = {
    storage: {
      local: {
        get: (keys, cb) => {
          const list = Array.isArray(keys) ? keys : [keys];
          const res = {};
          list.forEach((k) => { res[k] = savedStorage[k]; });
          if (cb) cb(res);
          return Promise.resolve(res);
        },
        set: (obj, cb) => {
          Object.assign(savedStorage, obj);
          if (cb) cb();
          return Promise.resolve();
        },
        remove: (keys, cb) => {
          (Array.isArray(keys) ? keys : [keys]).forEach((k) => delete savedStorage[k]);
          if (cb) cb();
          return Promise.resolve();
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

  const scraper = new BaseScraper({ portalSource: "TestPortal" });
  scraper.scrape = async () => {
    scraper.sendProgress("Continuing from existing...");
    assert.equal(scraper.addLead({ company: "New1", email: "new1@test.de" }, false), true);
    assert.equal(scraper.addLead({ company: "New2", email: "new2@test.de" }, false), true);
    assert.equal(scraper.addLead({ company: "New3", email: "new3@test.de" }, false), false);
    await scraper.finish({ totalChecked: 4 });
  };

  await scraper.start(4, false, 71, { perRunLimit: false });

  assert.equal(scraper.portalCount, 4);
  assert.equal(scraper.runCount, 2);
  assert.equal(scraper.runLimit, null);
  assert.equal(savedStorage.lastDisplayCount, 4);
  assert.equal(savedStorage.scrapingHistory[0].leadsFound, 2);
  assert.equal(savedStorage.lifetimeStats.totalLeads, 4);

  const progressCounts = sentMessages
    .filter((m) => m.action === "progress")
    .map((m) => ({ portalCount: m.portalCount, runLimit: m.runLimit }));
  assert.deepEqual(progressCounts, [
    { portalCount: 2, runLimit: null },
    { portalCount: 3, runLimit: null },
    { portalCount: 4, runLimit: null },
  ]);
});

test("Utils - BaseScraper syncs popup lead removals and remote resets during active scrapes", async () => {
  const changeListeners = [];
  let savedStorage = {};
  global.chrome = {
    storage: {
      local: {
        get: (keys, cb) => {
          const list = Array.isArray(keys) ? keys : [keys];
          const res = {};
          list.forEach((k) => { res[k] = savedStorage[k]; });
          if (cb) cb(res);
          return Promise.resolve(res);
        },
        set: (obj, cb) => {
          Object.assign(savedStorage, obj);
          if (cb) cb();
          return Promise.resolve();
        },
        remove: (keys, cb) => {
          (Array.isArray(keys) ? keys : [keys]).forEach((k) => delete savedStorage[k]);
          if (cb) cb();
          return Promise.resolve();
        },
      },
      onChanged: {
        addListener: (fn) => changeListeners.push(fn),
      },
    },
    runtime: {
      sendMessage: () => Promise.resolve(),
      onMessage: { addListener: () => {} },
    },
  };

  const scraper = new BaseScraper({ portalSource: "TestPortal" });
  await scraper.init();
  scraper.isScraping = true;
  scraper._isScrapingLoopActive = true;
  scraper.sessionId = "s-active";
  scraper.runLimit = 5;
  scraper.targetLimit = 5;

  scraper.addLead({ company: "Keep Co", email: "keep@test.de", extractedAt: "t1" }, false);
  scraper.addLead({ company: "Drop Co", email: "drop@test.de", extractedAt: "t2" }, false);
  scraper.addLead({ company: "Concurrent Co", email: "conc@test.de", extractedAt: "t3" }, false);

  const dropKey = BaseScraper._leadKey({ company: "Drop Co", email: "drop@test.de", extractedAt: "t2" });
  for (const fn of changeListeners) {
    fn(
      {
        scrapedDataSync: { newValue: { nonce: "n1", action: "remove", keys: [dropKey] } },
      },
      "local"
    );
  }

  assert.deepEqual(
    scraper.scrapedData.map((d) => d.email),
    ["keep@test.de", "conc@test.de"],
    "Deleted lead must be removed without dropping concurrently added leads"
  );
  assert.equal(scraper.portalCount, 2);
  assert.equal(scraper.runCount, 2);

  // Remote reset from another tab clears active scraper
  for (const fn of changeListeners) {
    fn(
      {
        isScraping: { oldValue: true, newValue: false },
        scrapedData: { oldValue: scraper.scrapedData, newValue: [] },
      },
      "local"
    );
  }
  assert.equal(scraper.isScraping, false);
  assert.equal(scraper.scrapedData.length, 0);
});
