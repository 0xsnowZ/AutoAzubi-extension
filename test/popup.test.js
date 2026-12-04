import test from "node:test";
import assert from "node:assert/strict";
import {
  POPUP_STORAGE_KEYS,
  detectPortalFromUrl,
  isUrlValid,
  resolveDeepEmailSetting,
  resolveRestoredCount,
  computeProgressPercent,
  clampLimitWithTotal,
  resolveStartupState,
} from "../src/popup/state.js";
import { bindPopup } from "../src/popup/main.js";
import { PopupMetrics } from "../src/popup/metrics.js";

test("Popup - POPUP_STORAGE_KEYS includes activeTabId", () => {
  assert.equal(POPUP_STORAGE_KEYS.includes("activeTabId"), true);
});

test("Popup - resolveDeepEmailSetting requires both host permissions and non-false pref", () => {
  assert.equal(resolveDeepEmailSetting(true, true), true);
  assert.equal(resolveDeepEmailSetting(undefined, true), true);
  assert.equal(resolveDeepEmailSetting(false, true), false);
  assert.equal(resolveDeepEmailSetting(true, false), false);
});

test("Popup - resolveRestoredCount preserves zero count without falling back to cross-portal total", () => {
  assert.equal(resolveRestoredCount(0, [{ email: "a@b.de" }, { email: "c@d.de" }]), 0);
  assert.equal(resolveRestoredCount(undefined, [{ email: "a@b.de" }]), 1);
  assert.equal(resolveRestoredCount(null, []), 0);
});

test("Popup - computeProgressPercent and clampLimitWithTotal guard against zero division", () => {
  assert.equal(computeProgressPercent(0, 0), 0);
  assert.equal(computeProgressPercent(25, 50), 50);
  assert.equal(computeProgressPercent(80, 50), 100);
  assert.equal(clampLimitWithTotal(50, 0), 50);
  assert.equal(clampLimitWithTotal(50, 12), 12);
});

test("Popup - resolveStartupState detects same-tab active, cross-tab conflict, and finished states", () => {
  assert.deepEqual(
    resolveStartupState({ isScraping: false, scrapedData: [] }, { id: 1 }, "Ausbildung.de"),
    { mode: "idle" }
  );
  assert.deepEqual(
    resolveStartupState({ isScraping: false, scrapedData: [{ email: "a@b.de" }] }, { id: 1 }, "Ausbildung.de"),
    { mode: "finished" }
  );
  assert.deepEqual(
    resolveStartupState(
      { isScraping: true, activeTabId: 10, activePortal: "Ausbildung.de" },
      { id: 10 },
      "Ausbildung.de"
    ),
    { mode: "query_active_tab" }
  );
  assert.deepEqual(
    resolveStartupState(
      { isScraping: true, activeTabId: 10, activePortal: "Ausbildung.de" },
      { id: 22 },
      "Ausbildung.de"
    ),
    { mode: "check_other_tab", otherTabId: 10, activePortal: "Ausbildung.de" }
  );
  assert.deepEqual(
    resolveStartupState(
      { isScraping: true, activeTabId: 10, activePortal: "Ausbildung.de" },
      { id: 10 },
      "Azubi.de"
    ),
    { mode: "conflict", otherTabId: 10, activePortal: "Ausbildung.de" }
  );
});

test("Popup - isUrlValid matches supported portals and rejects unsupported pages", () => {
  assert.equal(isUrlValid("https://www.arbeitsagentur.de/jobsuche"), true);
  assert.equal(isUrlValid("https://www.google.de/maps/search/IT"), true);
  assert.equal(isUrlValid("https://maps.google.de/"), true);
  assert.equal(isUrlValid("https://www.dasoertliche.de/"), true);
  assert.equal(isUrlValid("https://example.com"), false);
  assert.equal(isUrlValid("https://www.google.fr/maps/search/IT"), false);
  assert.equal(isUrlValid("https://evil.com/arbeitsagentur.de"), false);
  assert.equal(isUrlValid("https://example.com/?q=google.de/maps"), false);
  assert.equal(isUrlValid(""), false);
  assert.equal(detectPortalFromUrl("https://www.ausbildung.de/suche/")?.label, "Ausbildung.de");
  assert.equal(detectPortalFromUrl("https://www.google.com/maps/place/Demo")?.script, "dist/gmaps_script.js");
});

test("Popup - bindPopup completes init cleanly and wires all 4 portal buttons", async () => {
  function makeEl(id = "") {
    const listeners = {};
    const classSet = new Set();
    return {
      id,
      style: {},
      dataset: {},
      value: "50",
      innerText: "",
      textContent: "",
      innerHTML: "",
      checked: false,
      disabled: false,
      open: false,
      children: [],
      classList: {
        add: (...c) => c.forEach((x) => classSet.add(x)),
        remove: (...c) => c.forEach((x) => classSet.delete(x)),
        toggle: (c, f) =>
          f === undefined
            ? classSet.has(c)
              ? classSet.delete(c)
              : classSet.add(c)
            : f
              ? classSet.add(c)
              : classSet.delete(c),
        contains: (c) => classSet.has(c),
      },
      className: "",
      setAttribute: () => {},
      getAttribute: () => "",
      hasAttribute: () => false,
      removeAttribute: () => {},
      addEventListener: (ev, fn) => {
        (listeners[ev] = listeners[ev] || []).push(fn);
      },
      removeEventListener: () => {},
      dispatchEvent: (ev) => {
        (listeners[ev.type] || []).forEach((fn) => fn(ev));
      },
      click: () => {
        (listeners.click || []).forEach((fn) => fn({ target: null }));
      },
      querySelector: () => makeEl(),
      querySelectorAll: () => [],
      appendChild: () => {},
      append: () => {},
      replaceChildren: () => {},
      closest: () => null,
      remove: () => {},
      focus: () => {},
      parentElement: { querySelector: () => makeEl() },
      parentNode: { insertBefore: () => {} },
    };
  }

  const elements = new Map();
  const getEl = (id) => {
    if (!elements.has(id)) elements.set(id, makeEl(id));
    return elements.get(id);
  };

  const createdTabs = [];

  global.window = {
    matchMedia: () => ({ matches: false }),
    close: () => {},
  };
  Object.defineProperty(global, "navigator", {
    value: { language: "en-US" },
    configurable: true,
  });
  global.document = {
    body: makeEl("body"),
    head: makeEl("head"),
    documentElement: makeEl("html"),
    getElementById: (id) => getEl(id),
    querySelector: () => makeEl(),
    querySelectorAll: () => [],
    createElement: () => makeEl(),
    createDocumentFragment: () => makeEl(),
    addEventListener: () => {},
  };
  global.chrome = {
    tabs: {
      query: async () => [{ id: 1, url: "https://example.com" }],
      create: (opts) => createdTabs.push(opts.url),
      sendMessage: () => {},
    },
    storage: {
      local: {
        get: (keys, cb) => cb({ onboardingDone: true }),
        set: (obj, cb) => {
          if (cb) cb();
        },
        remove: (keys, cb) => {
          if (cb) cb();
        },
      },
    },
    permissions: {
      contains: (perms, cb) => cb(false),
    },
    runtime: {
      onMessage: { addListener: () => {} },
      sendMessage: () => {},
      lastError: null,
    },
  };

  await bindPopup();

  getEl("arbeitsagentur-btn").click();
  getEl("ausbildung-btn").click();
  getEl("aubiplus-btn").click();
  getEl("azubi-btn").click();

  assert.deepEqual(createdTabs, [
    "https://www.arbeitsagentur.de/jobsuche/suche?angebotsart=4&id=17907-44005832-32-S",
    "https://www.ausbildung.de/",
    "https://www.aubi-plus.de/",
    "https://www.azubi.de/ausbildungsplatz",
  ]);
});

test("Popup - reset clears storage from non-portal tab and syncs deep-lookup checkboxes", async () => {
  function makeEl(id = "") {
    const listeners = {};
    const classSet = new Set();
    return {
      id,
      style: {},
      dataset: {},
      value: "50",
      innerText: "",
      textContent: "",
      innerHTML: "",
      checked: false,
      disabled: false,
      open: false,
      children: [],
      classList: {
        add: (...c) => c.forEach((x) => classSet.add(x)),
        remove: (...c) => c.forEach((x) => classSet.delete(x)),
        toggle: (c, f) =>
          f === undefined
            ? classSet.has(c)
              ? classSet.delete(c)
              : classSet.add(c)
            : f
              ? classSet.add(c)
              : classSet.delete(c),
        contains: (c) => classSet.has(c),
      },
      className: "",
      setAttribute: () => {},
      getAttribute: () => "",
      hasAttribute: () => false,
      removeAttribute: () => {},
      addEventListener: (ev, fn) => {
        (listeners[ev] = listeners[ev] || []).push(fn);
      },
      removeEventListener: () => {},
      dispatchEvent: (ev) => {
        (listeners[ev.type] || []).forEach((fn) => fn(ev));
      },
      click: () => {
        (listeners.click || []).forEach((fn) => fn({ target: null }));
      },
      querySelector: () => makeEl(),
      querySelectorAll: () => [],
      appendChild: () => {},
      append: () => {},
      replaceChildren: () => {},
      closest: () => null,
      remove: () => {},
      focus: () => {},
      parentElement: { querySelector: () => makeEl() },
      parentNode: { insertBefore: () => {} },
    };
  }

  const elements = new Map();
  const getEl = (id) => {
    if (!elements.has(id)) elements.set(id, makeEl(id));
    return elements.get(id);
  };

  const store = {
    onboardingDone: true,
    scrapedData: [{ company: "Old Co", email: "old@test.de", source: "Ausbildung.de" }],
    lastDisplayCount: 1,
    ausbildungScrapingSession: { page: 2 },
    isScraping: false,
  };
  let permRequests = 0;

  const prevRaf = global.requestAnimationFrame;
  global.requestAnimationFrame = () => {};
  global.window = { matchMedia: () => ({ matches: false }), close: () => {} };
  Object.defineProperty(global, "navigator", { value: { language: "en-US" }, configurable: true });
  global.document = {
    body: makeEl("body"),
    head: makeEl("head"),
    documentElement: makeEl("html"),
    getElementById: (id) => getEl(id),
    querySelector: () => makeEl(),
    querySelectorAll: () => [],
    createElement: () => makeEl(),
    createDocumentFragment: () => makeEl(),
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  global.chrome = {
    tabs: {
      query: async () => [{ id: 1, url: "https://example.com" }],
      sendMessage: () => {},
    },
    storage: {
      local: {
        get: (keys, cb) => {
          const list = Array.isArray(keys) ? keys : [keys];
          const res = {};
          list.forEach((k) => { res[k] = store[k]; });
          if (cb) cb(res);
          return Promise.resolve(res);
        },
        set: (obj, cb) => {
          Object.assign(store, obj);
          if (cb) cb();
          return Promise.resolve();
        },
        remove: (keys, cb) => {
          (Array.isArray(keys) ? keys : [keys]).forEach((k) => delete store[k]);
          if (cb) cb();
          return Promise.resolve();
        },
      },
    },
    permissions: {
      contains: (perms, cb) => cb(false),
      request: (perms, cb) => {
        permRequests++;
        cb(true);
      },
    },
    runtime: {
      onMessage: { addListener: () => {} },
      sendMessage: () => {},
      lastError: null,
    },
  };

  try {
    await bindPopup();

    // Trigger Reset from unrelated tab (example.com) and confirm modal
    getEl("reset-btn").click();
    getEl("modalConfirm").onclick();
    await new Promise((r) => setTimeout(r, 20));

    assert.deepEqual(store.scrapedData, []);
    assert.equal(store.lastDisplayCount, 0);
    assert.equal(store.ausbildungScrapingSession, undefined);
    assert.notEqual(getEl("status-text").className, "status-value status-error");

    // Toggle GMaps deep lookup -> requests permissions and syncs Settings checkbox
    const gmapsToggle = getEl("gmaps-deep-lookup");
    const settingsToggle = getEl("deep-email-lookup");
    gmapsToggle.checked = true;
    gmapsToggle.dispatchEvent({ type: "change" });
    assert.equal(permRequests, 1);
    assert.equal(settingsToggle.checked, true);
    assert.equal(store.deepEmailLookup, true);
  } finally {
    global.requestAnimationFrame = prevRaf;
  }
});

test("Popup - start extraction continues from same-portal saved leads and isolates other portals", async () => {
  function makeEl(id = "") {
    const listeners = {};
    const classSet = new Set();
    return {
      id,
      style: {},
      dataset: {},
      value: "50",
      innerText: "",
      textContent: "",
      innerHTML: "",
      checked: false,
      disabled: false,
      open: false,
      children: [],
      classList: {
        add: (...c) => c.forEach((x) => classSet.add(x)),
        remove: (...c) => c.forEach((x) => classSet.delete(x)),
        toggle: (c, f) =>
          f === undefined
            ? classSet.has(c)
              ? classSet.delete(c)
              : classSet.add(c)
            : f
              ? classSet.add(c)
              : classSet.delete(c),
        contains: (c) => classSet.has(c),
      },
      className: "",
      setAttribute: () => {},
      getAttribute: () => "",
      hasAttribute: () => false,
      removeAttribute: () => {},
      addEventListener: (ev, fn) => {
        (listeners[ev] = listeners[ev] || []).push(fn);
      },
      removeEventListener: () => {},
      dispatchEvent: (ev) => {
        (listeners[ev.type] || []).forEach((fn) => fn(ev));
      },
      click: () => {
        (listeners.click || []).forEach((fn) => fn({ target: null }));
      },
      querySelector: () => makeEl(),
      querySelectorAll: () => [],
      appendChild: () => {},
      append: () => {},
      replaceChildren: () => {},
      closest: () => null,
      remove: () => {},
      focus: () => {},
      parentElement: { querySelector: () => makeEl() },
      parentNode: { insertBefore: () => {} },
    };
  }

  const prevRaf = global.requestAnimationFrame;
  const prevWindow = global.window;
  const prevDoc = global.document;
  const prevChrome = global.chrome;

  try {
    const setupScenario = async ({ url, savedLeads, initialLimit }) => {
      const elements = new Map();
      const getEl = (id) => {
        if (!elements.has(id)) elements.set(id, makeEl(id));
        return elements.get(id);
      };
      getEl("fetch-limit").value = String(initialLimit);

      const sentTabMessages = [];
      const portalLabel = detectPortalFromUrl(url)?.label;
      const portalCount = portalLabel ? savedLeads.filter((d) => d.source === portalLabel).length : 0;
      const store = {
        onboardingDone: true,
        scrapedData: savedLeads,
        lastDisplayCount: savedLeads.length,
        isScraping: false,
      };

      global.requestAnimationFrame = () => {};
      global.window = { matchMedia: () => ({ matches: false }), close: () => {} };
      global.document = {
        body: makeEl("body"),
        head: makeEl("head"),
        documentElement: makeEl("html"),
        getElementById: (id) => getEl(id),
        querySelector: () => makeEl(),
        querySelectorAll: () => [],
        createElement: () => makeEl(),
        createDocumentFragment: () => makeEl(),
        addEventListener: () => {},
        removeEventListener: () => {},
      };
      global.chrome = {
        tabs: {
          query: async () => [{ id: 10, url }],
          sendMessage: (tabId, msg, cb) => {
            sentTabMessages.push({ tabId, msg });
            if (msg.action === "getInitialInfo") {
              cb({ total: 733, scrapedCount: portalCount, isScraping: false, isPaused: false });
            } else if (msg.action === "start") {
              cb({ status: "started" });
            } else {
              cb({});
            }
          },
        },
        storage: {
          local: {
            get: (keys, cb) => {
              const list = Array.isArray(keys) ? keys : [keys];
              const res = {};
              list.forEach((k) => { res[k] = store[k]; });
              if (cb) cb(res);
              return Promise.resolve(res);
            },
            set: (obj, cb) => {
              Object.assign(store, obj);
              if (cb) cb();
              return Promise.resolve();
            },
            remove: (keys, cb) => {
              (Array.isArray(keys) ? keys : [keys]).forEach((k) => delete store[k]);
              if (cb) cb();
              return Promise.resolve();
            },
          },
        },
        permissions: { contains: (perms, cb) => cb(true) },
        runtime: { onMessage: { addListener: () => {} }, sendMessage: () => {}, lastError: null },
      };

      await bindPopup();
      getEl("fetch-limit").value = String(initialLimit);
      getEl("start-btn").click();
      await new Promise((r) => setTimeout(r, 25));

      const startCall = sentTabMessages.find((m) => m.msg && m.msg.action === "start");
      PopupMetrics.stopEtaTimer();
      return { getEl, store, startCall };
    };

    const existing50 = Array.from({ length: 50 }, (_, i) => ({
      company: `Co ${i}`,
      email: `a${i}@co.de`,
      source: "Ausbildung.de",
    }));

    // Same website with higher limit (50 -> 80) continues from 50 toward 80
    const sameRaise = await setupScenario({
      url: "https://www.ausbildung.de/suche/",
      savedLeads: existing50,
      initialLimit: 80,
    });
    assert.equal(sameRaise.startCall.msg.limit, 80);
    assert.equal(sameRaise.startCall.msg.perRunLimit, false);
    assert.equal(sameRaise.getEl("scraped-count").innerText, "50");
    assert.equal(sameRaise.store.lastDisplayCount, 50);

    // Same website with limit <= existing (50 -> +50 = 100) bumps target to 100 while continuing from 50
    const sameBump = await setupScenario({
      url: "https://www.ausbildung.de/suche/?page=5",
      savedLeads: existing50,
      initialLimit: 50,
    });
    assert.equal(sameBump.startCall.msg.limit, 100);
    assert.equal(sameBump.startCall.msg.perRunLimit, false);
    assert.equal(sameBump.getEl("fetch-limit").value, "100");
    assert.equal(sameBump.getEl("scraped-count").innerText, "50");

    // Different website starts at 0 even with 50 Ausbildung.de leads in storage
    const diffSite = await setupScenario({
      url: "https://www.arbeitsagentur.de/jobsuche/",
      savedLeads: existing50,
      initialLimit: 50,
    });
    assert.equal(diffSite.startCall.msg.limit, 50);
    assert.equal(diffSite.startCall.msg.perRunLimit, false);
    assert.equal(diffSite.getEl("scraped-count").innerText, "0");

    // Metrics speed/ETA uses sessionCount rather than cumulative total during continuation
    const speedEl = makeEl("scrape-speed");
    const etaEl = makeEl("eta-time");
    const elapsedEl = makeEl("elapsed-time");
    const limitEl = makeEl("fetch-limit");
    limitEl.value = "80";
    PopupMetrics.init({
      elapsedTime: elapsedEl,
      scrapeSpeed: speedEl,
      etaTime: etaEl,
      limitInput: limitEl,
      getI18nString: (k) => (k === "metricsPerMin" ? "/min" : k === "metricsDone" ? "Done" : k),
    });
    PopupMetrics._scrapeStartTime = Date.now() - 30000;
    PopupMetrics.updateMetrics(65, 15);
    assert.match(speedEl.textContent, /^30\.\d\/min$/);
    assert.match(etaEl.textContent, /^~0:30|0:31$/);
  } finally {
    PopupMetrics.stopEtaTimer();
    global.requestAnimationFrame = prevRaf;
    global.window = prevWindow;
    global.document = prevDoc;
    global.chrome = prevChrome;
  }
});
