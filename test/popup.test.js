const test = require("node:test");
const assert = require("node:assert/strict");
const {
  POPUP_STORAGE_KEYS,
  isUrlValid,
  resolveDeepEmailSetting,
  resolveRestoredCount,
  computeProgressPercent,
  clampLimitWithTotal,
  resolveStartupState,
} = require("../popup.js");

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
  assert.equal(isUrlValid("https://www.dasoertliche.de/"), true);
  assert.equal(isUrlValid("https://example.com"), false);
  assert.equal(isUrlValid(""), false);
});

test("Popup - DOMContentLoaded completes init without TDZ errors and wires all 4 portal buttons", async () => {
  const fs = require("node:fs");
  const path = require("node:path");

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
        toggle: (c, f) => (f === undefined ? (classSet.has(c) ? classSet.delete(c) : classSet.add(c)) : f ? classSet.add(c) : classSet.delete(c)),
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

  let domReadyHandler = null;
  const createdTabs = [];

  global.window = {
    AutoAzubiI18n: require("../popup_i18n.js"),
    matchMedia: () => ({ matches: false }),
    close: () => {},
  };
  global.PopupMetrics = {
    init: () => {},
    startEtaTimer: () => {},
    stopEtaTimer: () => {},
    resetDisplay: () => {},
    updateMetrics: () => {},
    saveFinalMetrics: () => {},
    restoreFinished: () => {},
  };
  global.PopupHistory = { render: () => {} };
  global.PopupGmaps = { init: () => {} };
  global.PopupOnboarding = { checkAndShow: () => {} };
  global.showToast = () => {};
  global.navigator = { language: "en-US" };

  global.document = {
    body: makeEl("body"),
    head: makeEl("head"),
    documentElement: makeEl("html"),
    getElementById: (id) => getEl(id),
    querySelector: () => makeEl(),
    querySelectorAll: () => [],
    createElement: () => makeEl(),
    createDocumentFragment: () => makeEl(),
    addEventListener: (ev, fn) => {
      if (ev === "DOMContentLoaded") domReadyHandler = fn;
    },
  };

  global.chrome = {
    tabs: {
      query: async () => [{ id: 1, url: "https://example.com" }],
      create: (opts) => createdTabs.push(opts.url),
      sendMessage: () => {},
    },
    storage: {
      local: {
        get: (keys, cb) => cb({}),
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

  // Load fresh popup.js in browser-like global scope
  const popupCode = fs.readFileSync(path.join(__dirname, "../popup.js"), "utf8");
  const fn = new Function("module", "exports", popupCode);
  const fakeModule = { exports: {} };
  fn(fakeModule, fakeModule.exports);

  assert.equal(typeof domReadyHandler, "function");
  await domReadyHandler();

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

