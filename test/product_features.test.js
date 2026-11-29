import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseHTML } from "linkedom";

import {
  EMAIL_SCORE_TIERS,
  extractEmailFromHtml,
  scoreEmailPriority,
  selectBestEmail,
} from "../src/core/email.js";
import { crawlWebsiteForEmail } from "../src/core/crawler.js";
import { extractJobTitleFromDoc } from "../src/core/extractors.js";
import { BaseScraper } from "../src/core/base_scraper.js";
import { ArbeitsagenturScraper } from "../src/scrapers/arbeitsagentur.js";
import { createPreviewController, filterPreviewLeads } from "../src/popup/preview.js";
import { PopupHistory } from "../src/popup/history.js";
import { showResumeBanner } from "../src/popup/banners.js";
import { showToast } from "../src/popup/toast.js";
import { PopupGmaps } from "../src/popup/gmaps.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.join(__dirname, "fixtures");

function loadFixture(name) {
  return fs.readFileSync(path.join(FIXTURES_DIR, name), "utf8");
}

test("Email Ranking - prioritizes Ausbildung & HR addresses over generic info@ and datenschutz@", () => {
  assert.ok(scoreEmailPriority("ausbildung@firma.de") === EMAIL_SCORE_TIERS.AUSBILDUNG);
  assert.ok(scoreEmailPriority("karriere@firma.de") === EMAIL_SCORE_TIERS.HR_CAREERS);
  assert.ok(scoreEmailPriority("max.mueller@firma.de") === EMAIL_SCORE_TIERS.SPECIFIC);
  assert.ok(scoreEmailPriority("info@firma.de") === EMAIL_SCORE_TIERS.GENERIC);
  assert.ok(scoreEmailPriority("datenschutz@firma.de") === EMAIL_SCORE_TIERS.ADMIN_LEGAL);

  const chosen = selectBestEmail([
    "datenschutz@firma.de",
    "info@firma.de",
    "bewerbung@firma.de",
    "ausbildung@firma.de",
  ]);
  assert.equal(chosen, "ausbildung@firma.de");

  const html = `
    <footer>
      <a href="mailto:datenschutz@firma-demo.de">Datenschutz</a>
      <a href="mailto:info@firma-demo.de">Kontakt</a>
    </footer>
    <section>
      Bewerben Sie sich jetzt bei <a href="mailto:ausbildung@firma-demo.de">Ausbildungsteam</a>
    </section>
  `;
  assert.equal(extractEmailFromHtml(html), "ausbildung@firma-demo.de");
});

test("Crawler HR Upgrade - upgrades homepage info@ to /karriere email when available", async () => {
  const prevChrome = global.chrome;
  const prevDOMParser = global.DOMParser;
  const parsed = parseHTML("<html></html>");
  global.DOMParser = parsed.DOMParser;

  const calls = [];
  global.chrome = {
    runtime: {
      sendMessage: async (msg) => {
        calls.push(msg.url);
        if (msg.url === "https://firma-upgrade-demo.de/") {
          return {
            success: true,
            text: `
              <html><body>
                <footer>info@firma-upgrade-demo.de</footer>
                <a href="/karriere">Karriere &amp; Ausbildung</a>
                <a href="/impressum">Impressum</a>
              </body></html>
            `,
          };
        }
        if (msg.url === "https://firma-upgrade-demo.de/karriere") {
          return {
            success: true,
            text: '<p>Bewerbung an: <a href="mailto:ausbildung@firma-upgrade-demo.de">Mail</a></p>',
          };
        }
        return { success: false };
      },
    },
  };

  try {
    const email = await crawlWebsiteForEmail("https://firma-upgrade-demo.de");
    assert.equal(email, "ausbildung@firma-upgrade-demo.de");
    assert.deepEqual(calls, [
      "https://firma-upgrade-demo.de/",
      "https://firma-upgrade-demo.de/karriere",
    ]);

    // Homepage already having Tier 4 email must short-circuit without extra requests
    calls.length = 0;
    global.chrome.runtime.sendMessage = async (msg) => {
      calls.push(msg.url);
      return {
        success: true,
        text: '<a href="mailto:azubi@sofort-demo.de">Azubi</a><a href="/impressum">Impressum</a>',
      };
    };
    const immediateEmail = await crawlWebsiteForEmail("https://sofort-demo.de");
    assert.equal(immediateEmail, "azubi@sofort-demo.de");
    assert.equal(calls.length, 1);
  } finally {
    global.chrome = prevChrome;
    global.DOMParser = prevDOMParser;
  }
});

test("Job Title Extraction - captures JobPosting title from fixtures & Arbeitsagentur card", () => {
  const ausbDoc = parseHTML(loadFixture("ausbildung_detail_direct.html")).document;
  assert.equal(
    extractJobTitleFromDoc(ausbDoc, "Musterwerk GmbH"),
    "Ausbildung Fachinformatiker Anwendungsentwicklung"
  );

  const azubiDoc = parseHTML(loadFixture("azubi_detail.html")).document;
  assert.equal(extractJobTitleFromDoc(azubiDoc, "Rhein Elektro Muster GmbH"), "Fachinformatiker Systemintegration");

  const prevDoc = global.document;
  try {
    global.document = parseHTML(loadFixture("arbeitsagentur_page.html")).document;
    const aa = new ArbeitsagenturScraper();
    const info = aa.extractInfo();
    assert.equal(info.company, "Nordlicht IT Systeme GmbH");
    assert.equal(info.jobTitle, "Fachinformatiker Systemintegration (m/w/d)");
  } finally {
    global.document = prevDoc;
  }
});

test("Interactive Preview - filters by portal pill and search query, expands detail row, and deletes leads", () => {
  const popupDoc = parseHTML(fs.readFileSync(path.join(__dirname, "../popup.html"), "utf8")).document;
  const prevDoc = global.document;
  global.document = popupDoc;

  try {
    const sampleLeads = [
      {
        company: "Musterwerk GmbH",
        jobTitle: "Fachinformatiker",
        email: "karriere@musterwerk-gmbh.de",
        address: "Musterstraße 10, 10115 Berlin",
        contact: "Frau König",
        phone: "030 112233",
        website: "https://musterwerk-gmbh.de",
        source: "Ausbildung.de",
        extractedAt: "2026-11-29T10:00:00Z",
      },
      {
        company: "Alpen Logistik Demo GmbH",
        jobTitle: "Spedition",
        email: "info@alpen-logistik-demo.de",
        address: "Bergstraße 12, 80335 München",
        website: "https://alpen-logistik-demo.de",
        source: "Google Maps",
        extractedAt: "2026-11-29T10:05:00Z",
      },
    ];

    assert.equal(filterPreviewLeads(sampleLeads, { portal: "Ausbildung.de", query: "" }).length, 1);
    assert.equal(filterPreviewLeads(sampleLeads, { portal: "all", query: "spedition" }).length, 1);

    const previewSection = popupDoc.getElementById("preview-section");
    previewSection.open = true;
    const searchInput = popupDoc.getElementById("preview-search");
    const pillsContainer = popupDoc.getElementById("preview-portal-pills");
    const tbody = popupDoc.getElementById("preview-tbody");
    const deletedLeads = [];
    const clearedScopes = [];

    const controller = createPreviewController({
      previewSection,
      previewCount: popupDoc.getElementById("preview-count"),
      previewTbody: tbody,
      previewEmpty: popupDoc.getElementById("preview-empty"),
      previewTableWrap: popupDoc.getElementById("preview-table-wrap"),
      previewFooterNote: popupDoc.getElementById("preview-footer-note"),
      previewToolbar: popupDoc.getElementById("preview-toolbar"),
      previewSearch: searchInput,
      previewPortalPills: pillsContainer,
      previewClearFilteredBtn: popupDoc.getElementById("preview-clear-filtered-btn"),
      sendMessageToTab: () => {},
      getStrings: () => ({}),
      onDeleteLead: (row) => deletedLeads.push(row),
      onClearFiltered: (scope) => clearedScopes.push(scope),
    });

    controller.renderPreviewTable(sampleLeads);
    assert.equal(tbody.querySelectorAll("tr.preview-row").length, 2);
    assert.equal(pillsContainer.querySelectorAll("button.preview-portal-pill").length, 3);

    // Clicking first lead row expands detail view
    tbody.querySelector("tr.preview-row").click();
    const detailRows = tbody.querySelectorAll("tr.preview-detail-row");
    assert.equal(detailRows.length, 1);
    assert.ok(detailRows[0].textContent.includes("Spedition"));

    // Clicking portal pill filters table & getFilteredData()
    pillsContainer.querySelectorAll("button.preview-portal-pill")[1].click();
    assert.equal(controller.getFilteredData().length, 1);
    assert.equal(controller.getFilteredData()[0].company, "Musterwerk GmbH");

    // Clicking row delete invokes callback with exact row
    tbody.querySelector("button.preview-delete-btn").click();
    assert.equal(deletedLeads.length, 1);
    assert.equal(deletedLeads[0].email, "karriere@musterwerk-gmbh.de");

    // Search input narrows view and Clear View button reports active filter
    searchInput.value = "Muster";
    searchInput.dispatchEvent(new popupDoc.defaultView.Event("input"));
    assert.equal(controller.getFilteredData().length, 1);
    popupDoc.getElementById("preview-clear-filtered-btn").click();
    assert.deepEqual(clearedScopes, [{ portal: "Ausbildung.de", query: "Muster" }]);
  } finally {
    global.document = prevDoc;
  }
});

test("Session History Snapshots - stores leads per sessionId and renders Excel re-download button", async () => {
  const popupDoc = parseHTML(fs.readFileSync(path.join(__dirname, "../popup.html"), "utf8")).document;
  const prevDoc = global.document;
  const prevChrome = global.chrome;
  const prevNav = Object.getOwnPropertyDescriptor(global, "navigator");

  const store = {};
  global.document = popupDoc;
  Object.defineProperty(global, "navigator", { value: { language: "en-US" }, configurable: true });
  global.chrome = {
    storage: {
      local: {
        get: (keys, cb) => {
          const res = {};
          for (const k of Array.isArray(keys) ? keys : [keys]) res[k] = store[k];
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
    runtime: {
      sendMessage: () => Promise.resolve(),
    },
  };

  try {
    const scraper = new BaseScraper({ portalSource: "Ausbildung.de" });
    scraper.scrape = async () => {
      scraper.addLead(
        {
          company: "Nordlicht GmbH",
          jobTitle: "IT-Systemkaufmann",
          email: "azubi@nordlicht-demo.de",
          address: "Hamburg",
        },
        false
      );
      await scraper.finish({ totalChecked: 2 });
    };

    await scraper.start(5, true, 12);

    assert.equal(store.scrapingHistory.length, 1);
    const savedSessionId = store.scrapingHistory[0].id;
    assert.equal(store.scrapedData[0].sessionId, savedSessionId);
    assert.equal(store.sessionDatasets[savedSessionId].length, 1);
    assert.equal(store.sessionDatasets[savedSessionId][0].jobTitle, "IT-Systemkaufmann");

    // Simulate clearing live workspace scrapedData; history snapshot must still allow re-download
    store.scrapedData = [];

    const exportedCalls = [];
    const listEl = popupDoc.getElementById("history-list");
    const emptyEl = popupDoc.getElementById("history-empty");
    PopupHistory.render(listEl, emptyEl, "en", {
      onExportExcel: (dataset, session) => exportedCalls.push({ format: "xlsx", dataset, session }),
    });

    const buttons = listEl.querySelectorAll(".history-export-btn");
    assert.equal(buttons.length, 1, "History card should render Excel re-download button");
    buttons[0].click();

    assert.equal(exportedCalls.length, 1);
    assert.equal(exportedCalls[0].format, "xlsx");
    assert.equal(exportedCalls[0].dataset[0].email, "azubi@nordlicht-demo.de");
    assert.equal(exportedCalls[0].dataset[0].jobTitle, "IT-Systemkaufmann");
  } finally {
    global.document = prevDoc;
    global.chrome = prevChrome;
    if (prevNav) Object.defineProperty(global, "navigator", prevNav);
  }
});

test("UX Enhancements - keyboard preview expand, localized detail fields, global resume banner & toast stack cap", () => {
  const popupDoc = parseHTML(fs.readFileSync(path.join(__dirname, "../popup.html"), "utf8")).document;
  const prevDoc = global.document;
  const prevChrome = global.chrome;
  const prevRaf = global.requestAnimationFrame;

  global.document = popupDoc;
  global.requestAnimationFrame = () => {};
  const storageSetCalls = [];
  global.chrome = {
    storage: {
      local: {
        set: (items) => storageSetCalls.push(items),
      },
    },
  };

  try {
    // 1. Preview keyboard expand, localized detail labels & filter-change callback
    const previewSection = popupDoc.getElementById("preview-section");
    previewSection.open = true;
    const tbody = popupDoc.getElementById("preview-tbody");
    const filterEvents = [];

    const controller = createPreviewController({
      previewSection,
      previewCount: popupDoc.getElementById("preview-count"),
      previewTbody: tbody,
      previewEmpty: popupDoc.getElementById("preview-empty"),
      previewTableWrap: popupDoc.getElementById("preview-table-wrap"),
      previewFooterNote: popupDoc.getElementById("preview-footer-note"),
      previewToolbar: popupDoc.getElementById("preview-toolbar"),
      previewSearch: popupDoc.getElementById("preview-search"),
      previewPortalPills: popupDoc.getElementById("preview-portal-pills"),
      previewClearFilteredBtn: popupDoc.getElementById("preview-clear-filtered-btn"),
      sendMessageToTab: () => {},
      getStrings: () => ({ detailRole: "Stelle", previewRemoveLead: "Lead entfernen" }),
      onFilterChange: (meta) => filterEvents.push(meta),
    });

    controller.renderPreviewTable([
      {
        company: "Bau & Co KG",
        jobTitle: "Elektroniker",
        email: "azubi@bau-demo.de",
        source: "Ausbildung.de",
      },
    ]);

    assert.equal(filterEvents.length, 1);
    assert.deepEqual(filterEvents[0], { total: 1, filtered: 1, isFiltering: false });

    const row = tbody.querySelector("tr.preview-row");
    assert.equal(row.getAttribute("role"), "button");
    assert.equal(row.getAttribute("aria-expanded"), "false");
    const keyEv = new popupDoc.defaultView.Event("keydown", { bubbles: true });
    keyEv.key = "Enter";
    row.dispatchEvent(keyEv);
    const expandedRow = tbody.querySelector("tr.preview-row");
    assert.equal(expandedRow.getAttribute("aria-expanded"), "true");
    assert.ok(tbody.querySelector("tr.preview-detail-row").textContent.includes("Stelle:"));

    // 2. Resume banner mounts right after .tabs (global across tabs) and dismiss preserves storage state
    showResumeBanner({
      leadCount: 12,
      portalName: "Ausbildung.de",
      strings: { dismissBtn: "Schließen", resumeBannerTitle: "Paused", resumeBannerDesc: "{count} leads" },
    });
    const banner = popupDoc.getElementById("resume-banner");
    assert.ok(banner);
    assert.equal(banner.previousElementSibling.classList.contains("tabs"), true);
    assert.equal(popupDoc.getElementById("resume-banner-dismiss").getAttribute("aria-label"), "Schließen");
    popupDoc.getElementById("resume-banner-dismiss").click();
    assert.equal(popupDoc.getElementById("resume-banner"), null);
    assert.equal(storageSetCalls.length, 0, "Dismissing banner must not wipe recoverable session flags");

    // 3. Toast container caps simultaneous stack at 3 and includes close button
    const toastContainer = popupDoc.getElementById("toast-container");
    showToast(toastContainer, "First", "info", 5000);
    showToast(toastContainer, "Second", "success", 5000);
    showToast(toastContainer, "Third", "warning", 5000);
    showToast(toastContainer, "Fourth", "error", 5000);
    assert.equal(toastContainer.children.length, 3);
    assert.ok(toastContainer.querySelector(".toast-close"));
  } finally {
    global.document = prevDoc;
    global.chrome = prevChrome;
    global.requestAnimationFrame = prevRaf;
  }
});

test("GMaps UX - Stop Batch stops active queue without clearing chips and syncs per-city limit", async () => {
  const popupDoc = parseHTML(fs.readFileSync(path.join(__dirname, "../popup.html"), "utf8")).document;
  const prevDoc = global.document;
  const prevChrome = global.chrome;
  const prevRaf = global.requestAnimationFrame;

  global.document = popupDoc;
  global.requestAnimationFrame = () => {};

  const sentMessages = [];
  const limitUpdates = [];
  const store = {
    gmapsQueue: [
      { keyword: "IT", city: "Berlin" },
      { keyword: "IT", city: "München" },
    ],
    gmapsBatchState: {
      active: true,
      currentIndex: 0,
      items: [
        { keyword: "IT", city: "Berlin" },
        { keyword: "IT", city: "München" },
      ],
    },
  };

  global.chrome = {
    storage: {
      local: {
        get: (keys, cb) => {
          const out = {};
          for (const k of Array.isArray(keys) ? keys : [keys]) out[k] = store[k];
          if (cb) cb(out);
        },
        set: (items, cb) => {
          Object.assign(store, items);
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

  try {
    const runBtn = popupDoc.getElementById("gmaps-queue-run-btn");
    const stopBtn = popupDoc.getElementById("gmaps-queue-stop-btn");
    const limitInput = popupDoc.getElementById("gmaps-limit-input");
    const queueList = popupDoc.getElementById("gmaps-queue-list");

    PopupGmaps.init({
      keywordInput: popupDoc.getElementById("gmaps-keyword"),
      cityInput: popupDoc.getElementById("gmaps-city"),
      keywordDropdown: popupDoc.getElementById("gmaps-keyword-dropdown"),
      cityDropdown: popupDoc.getElementById("gmaps-city-dropdown"),
      searchBtn: popupDoc.getElementById("gmaps-search-btn"),
      queueListEl: queueList,
      queueAddBtn: popupDoc.getElementById("gmaps-queue-add-btn"),
      queueRunBtn: runBtn,
      queueStopBtn: stopBtn,
      queueClearBtn: popupDoc.getElementById("gmaps-queue-clear-btn"),
      queueStatusEl: popupDoc.getElementById("gmaps-queue-status"),
      gmapsLimitInput: limitInput,
      getLimit: () => 50,
      onLimitChange: (v) => limitUpdates.push(v),
      getSettings: () => ({}),
      toastContainer: popupDoc.getElementById("toast-container"),
      getI18nString: (k) => k,
    });

    await new Promise((r) => setTimeout(r, 15));
    assert.equal(stopBtn.classList.contains("hidden"), false, "Stop button should show when batch is active");
    assert.equal(runBtn.classList.contains("hidden"), true, "Run button should hide while batch runs");

    stopBtn.click();
    assert.ok(sentMessages.some((m) => m.action === "stopGmapsQueue"), "Stop must signal stopGmapsQueue");
    assert.equal(store.gmapsQueue.length, 2, "Stop must preserve queued items");
    assert.equal(queueList.children.length, 2, "Queued chips must remain visible after Stop");
    assert.equal(stopBtn.classList.contains("hidden"), true);
    assert.equal(runBtn.classList.contains("hidden"), false);

    limitInput.value = "120";
    limitInput.dispatchEvent(new popupDoc.defaultView.Event("change"));
    assert.deepEqual(limitUpdates, [120]);
  } finally {
    global.document = prevDoc;
    global.chrome = prevChrome;
    global.requestAnimationFrame = prevRaf;
  }
});

