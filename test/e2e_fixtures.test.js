import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseHTML } from "linkedom";

import { crawledDomains } from "../src/core/crawler.js";
import { companyProfileWebsiteCache } from "../src/core/extractors.js";
import { ArbeitsagenturScraper } from "../src/scrapers/arbeitsagentur.js";
import { AusbildungScraper } from "../src/scrapers/ausbildung.js";
import { AubiPlusScraper } from "../src/scrapers/aubiplus.js";
import { AzubiScraper } from "../src/scrapers/azubi.js";
import { GMapsScraper } from "../src/scrapers/gmaps.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.join(__dirname, "fixtures");

function loadFixture(name) {
  return fs.readFileSync(path.join(FIXTURES_DIR, name), "utf8");
}

function createTestEnv(initialHtml, pageUrl, routes = {}) {
  crawledDomains.clear();
  companyProfileWebsiteCache.clear();

  const parsed = parseHTML(initialHtml);
  const { document, window, DOMParser } = parsed;
  window.location = new URL(pageUrl);

  const storageData = {};
  const sentMessages = [];

  const prevGlobals = {
    document: global.document,
    window: global.window,
    DOMParser: global.DOMParser,
    fetch: global.fetch,
    chrome: global.chrome,
  };

  global.document = document;
  global.window = window;
  global.DOMParser = DOMParser;

  global.fetch = async (url) => {
    const html = routes[url];
    if (html === undefined) {
      return { ok: false, status: 404, headers: { get: () => null }, text: async () => "" };
    }
    return { ok: true, status: 200, headers: { get: () => null }, text: async () => html };
  };

  global.chrome = {
    runtime: {
      id: "e2e-test-ext",
      onMessage: { addListener: () => {} },
      getURL: (p) => `chrome-extension://test/${p}`,
      sendMessage: async (msg) => {
        sentMessages.push(msg);
        if (msg.action === "fetch_text" || msg.action === "fetch_text_utf8") {
          const text = routes[msg.url];
          if (text !== undefined) {
            return { success: true, text };
          }
          return { success: false, error: `Unmocked URL: ${msg.url}` };
        }
        return { success: true };
      },
    },
    storage: {
      local: {
        get: (keys, cb) => {
          const res = {};
          const keyList = Array.isArray(keys) ? keys : [keys];
          for (const k of keyList) res[k] = storageData[k];
          if (typeof cb === "function") cb(res);
          return Promise.resolve(res);
        },
        set: (items, cb) => {
          Object.assign(storageData, items);
          if (typeof cb === "function") cb();
          return Promise.resolve();
        },
        remove: (keys, cb) => {
          for (const k of Array.isArray(keys) ? keys : [keys]) delete storageData[k];
          if (typeof cb === "function") cb();
          return Promise.resolve();
        },
      },
    },
  };

  return {
    document,
    window,
    storageData,
    sentMessages,
    restore() {
      global.document = prevGlobals.document;
      global.window = prevGlobals.window;
      global.DOMParser = prevGlobals.DOMParser;
      global.fetch = prevGlobals.fetch;
      global.chrome = prevGlobals.chrome;
    },
  };
}

test("E2E Fixture - AusbildungScraper paginates page 1 -> page 2 and falls back to Impressum deep crawl", async () => {
  const routes = {
    "https://www.ausbildung.de/stellen/fachinformatiker-musterwerk-101": loadFixture("ausbildung_detail_direct.html"),
    "https://www.ausbildung.de/suche/?page=2": loadFixture("ausbildung_search_p2.html"),
    "https://www.ausbildung.de/stellen/industriemechaniker-maschinenbau-102": loadFixture("ausbildung_detail_nodirect.html"),
    "https://beispiel-maschinenbau.de/": loadFixture("company_home.html"),
    "https://beispiel-maschinenbau.de/impressum": loadFixture("company_impressum.html"),
  };

  const env = createTestEnv(
    loadFixture("ausbildung_search.html"),
    "https://www.ausbildung.de/suche/",
    routes
  );

  try {
    const scraper = new AusbildungScraper();
    scraper.settings.deepEmailLookup = true;

    const total = await scraper.countResults();
    assert.equal(total, 2);

    await scraper.start(2, true, 10);

    assert.equal(scraper.scrapedData.length, 2);
    assert.equal(scraper.scrapedData[0].company, "Musterwerk GmbH");
    assert.equal(scraper.scrapedData[0].email, "karriere@musterwerk-gmbh.de");
    assert.equal(scraper.scrapedData[0].address, "Musterstraße 10, 10115, Berlin");
    assert.equal(scraper.scrapedData[0].phone, "+4930112233");

    assert.equal(scraper.scrapedData[1].company, "Beispiel Maschinenbau GmbH");
    assert.equal(scraper.scrapedData[1].email, "bewerbung@beispiel-maschinenbau.de");
    assert.equal(scraper.scrapedData[1].website, "https://beispiel-maschinenbau.de");

    const finishMsg = env.sentMessages.find((m) => m.action === "finished");
    assert.equal(finishMsg?.count, 2);
  } finally {
    env.restore();
  }
});

test("E2E Fixture - AubiPlusScraper paginates next links, deobfuscates ### emails, and deep-crawls", async () => {
  const routes = {
    "https://www.aubi-plus.de/suche?page=2": loadFixture("aubiplus_search_p2.html"),
    "https://www.aubi-plus.de/ausbildung/detail/201": loadFixture("aubiplus_detail.html"),
    "https://www.aubi-plus.de/ausbildung/detail/202": loadFixture("aubiplus_detail_202.html"),
    "https://beispiel-maschinenbau.de/": loadFixture("company_home.html"),
    "https://beispiel-maschinenbau.de/impressum": loadFixture("company_impressum.html"),
  };

  const env = createTestEnv(
    loadFixture("aubiplus_search.html"),
    "https://www.aubi-plus.de/suche",
    routes
  );

  try {
    const scraper = new AubiPlusScraper();
    scraper.settings.deepEmailLookup = true;

    const total = await scraper.countResults();
    assert.equal(total, 2);

    await scraper.start(2, true, 20);

    assert.equal(scraper.scrapedData.length, 2);
    assert.equal(scraper.scrapedData[0].company, "Stern Bau & Technik GmbH");
    assert.equal(scraper.scrapedData[0].email, "ausbildung@stern-bau.de");
    assert.equal(scraper.scrapedData[0].contact, "Frau Elena Weber");
    assert.equal(scraper.scrapedData[0].phone, "+49 89 445566");

    assert.equal(scraper.scrapedData[1].company, "Beispiel Maschinenbau GmbH");
    assert.equal(scraper.scrapedData[1].email, "bewerbung@beispiel-maschinenbau.de");
  } finally {
    env.restore();
  }
});

test("E2E Fixture - AzubiScraper extracts job links and scrapes detail pages end-to-end", async () => {
  const routes = {
    "https://www.azubi.de/ausbildungsplatz/1001-fachinformatiker": loadFixture("azubi_detail.html"),
    "https://www.azubi.de/ausbildung/stellenanzeige/1002": loadFixture("azubi_detail_1002.html"),
  };

  const env = createTestEnv(
    loadFixture("azubi_search.html"),
    "https://www.azubi.de/ausbildungsplatz",
    routes
  );

  try {
    const scraper = new AzubiScraper();

    const total = await scraper.countResults();
    assert.equal(total, 2);

    await scraper.start(2, true, 30);

    assert.equal(scraper.scrapedData.length, 2);
    assert.equal(scraper.scrapedData[0].company, "Rhein Elektro Muster GmbH");
    assert.equal(scraper.scrapedData[0].email, "ausbildung@rhein-elektro-test.de");
    assert.equal(scraper.scrapedData[0].address, "Domstraße 5, 50668 Köln");
    assert.equal(scraper.scrapedData[0].phone, "0221889900");

    assert.equal(scraper.scrapedData[1].company, "Wärme & Wasser Nord GmbH");
    assert.equal(scraper.scrapedData[1].email, "bewerbung@waerme-nord-test.de");
    assert.equal(scraper.scrapedData[1].address, "Hafenring 18, 28195 Bremen");

    const finishMsg = env.sentMessages.find((m) => m.action === "finished");
    assert.equal(finishMsg?.early, false);
    assert.equal(finishMsg?.empty, false);
    assert.equal(finishMsg?.totalChecked, 2);
  } finally {
    env.restore();
  }
});

test("E2E Fixture - ArbeitsagenturScraper iterates cards and triggers Deep Email Lookup on external website", async () => {
  const routes = {
    "https://www.beispiel-maschinenbau.de/": loadFixture("company_home.html"),
    "https://www.beispiel-maschinenbau.de/impressum": loadFixture("company_impressum.html"),
  };

  const env = createTestEnv(
    loadFixture("arbeitsagentur_page.html"),
    "https://www.arbeitsagentur.de/jobsuche/suche",
    routes
  );

  try {
    const doc = env.document;
    // Wire card-click DOM panel update to emulate SPA switching job details on click
    doc.getElementById("ergebnisliste-item-1").addEventListener("click", () => {
      doc.getElementById("agdarstellung-arbeitgeber").textContent = "Beispiel Maschinenbau GmbH";
      doc.getElementById("detail-bewerbung-adresse").innerHTML =
        "Beispiel Maschinenbau GmbH<br>Herr Thomas Kroll<br>Werkstraße 22<br>70173 Stuttgart";
      const mailEl = doc.getElementById("detail-bewerbung-mail");
      if (mailEl) mailEl.remove();
      const telEl = doc.getElementById("detail-bewerbung-telefon");
      if (telEl) {
        telEl.setAttribute("href", "tel:+49711998877");
        telEl.textContent = "+49 711 998877";
      }
      doc.getElementById("agdarstellung-websitelink").setAttribute("href", "https://www.beispiel-maschinenbau.de");
    });

    const scraper = new ArbeitsagenturScraper();
    scraper.settings.deepEmailLookup = true;

    let filterToggleClicks = 0;
    const fakeFilterBtn = doc.createElement("button");
    fakeFilterBtn.id = "filter-toggle";
    fakeFilterBtn.addEventListener("click", () => {
      filterToggleClicks++;
    });
    doc.body.appendChild(fakeFilterBtn);

    const total = await scraper.countResults();
    assert.equal(total, 2);
    assert.equal(filterToggleClicks, 0, "countResults must not mutate live page filters on popup open");

    await scraper.start(2, true, 40);

    assert.equal(scraper.scrapedData.length, 2);
    assert.equal(scraper.scrapedData[0].company, "Nordlicht IT Systeme GmbH");
    assert.equal(scraper.scrapedData[0].contact, "Frau Lena Bergmann");
    assert.equal(scraper.scrapedData[0].email, "azubi@nordlicht-systeme.de");

    assert.equal(scraper.scrapedData[1].company, "Beispiel Maschinenbau GmbH");
    assert.equal(scraper.scrapedData[1].email, "bewerbung@beispiel-maschinenbau.de");
    assert.equal(scraper.scrapedData[1].link, "https://www.beispiel-maschinenbau.de");
  } finally {
    env.restore();
  }
});

test("E2E Fixture - GMapsScraper scrapes DasÖrtliche search + detail + Impressum crawler", async () => {
  const searchUrl =
    "https://www.dasoertliche.de/?kw=Maschinenbau&ci=Stuttgart&form_name=search_nat";
  const routes = {
    [searchUrl]: loadFixture("dasoertliche_search.html"),
    "https://www.dasoertliche.de/detail/502": loadFixture("dasoertliche_detail.html"),
    "https://beispiel-maschinenbau.de/": loadFixture("company_home.html"),
    "https://beispiel-maschinenbau.de/impressum": loadFixture("company_impressum.html"),
  };

  const env = createTestEnv(
    "<html><body></body></html>",
    "https://www.google.de/maps/search/Maschinenbau+Stuttgart/",
    routes
  );

  try {
    const scraper = new GMapsScraper();
    scraper.settings.deepEmailLookup = true;

    const total = await scraper.countResults();
    assert.equal(total, 2);

    await scraper.start(2, true, 50);

    assert.equal(scraper.scrapedData.length, 2);
    assert.equal(scraper.scrapedData[0].company, "Alpen Logistik Demo GmbH");
    assert.equal(scraper.scrapedData[0].email, "info@alpen-logistik-demo.de");
    assert.equal(scraper.scrapedData[0].address, "Bergstraße 12, 80335 München");

    assert.equal(scraper.scrapedData[1].company, "Beispiel Maschinenbau GmbH");
    assert.equal(scraper.scrapedData[1].email, "bewerbung@beispiel-maschinenbau.de");
    assert.equal(scraper.scrapedData[1].website, "https://beispiel-maschinenbau.de");
  } finally {
    env.restore();
  }
});

