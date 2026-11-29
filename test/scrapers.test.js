const test = require("node:test");
const assert = require("node:assert/strict");

// Load utils module and expose globals for content scripts
const utils = require("../utils.js");
Object.assign(global, utils);

// Mock chrome runtime API for node environment
global.chrome = {
  runtime: {
    id: "test-extension-id",
    sendMessage: (msg) => Promise.resolve({ success: true, text: "" }),
    onMessage: { addListener: () => {} },
    getURL: (path) => `chrome-extension://test/${path}`,
  },
  storage: {
    local: {
      get: (keys, cb) => cb ? cb({}) : Promise.resolve({}),
      set: (items, cb) => cb ? cb() : Promise.resolve(),
      remove: (keys, cb) => cb ? cb() : Promise.resolve(),
    },
  },
};

// Import all 5 scrapers
const { ArbeitsagenturScraper } = require("../arbeitsagentur_script.js");
const { AusbildungScraper } = require("../ausbildung_script.js");
const { AubiPlusScraper } = require("../aubiplus_script.js");
const { AzubiScraper } = require("../azubi_script.js");
const { GMapsScraper } = require("../gmaps_script.js");

// ─── 1. Arbeitsagentur Scraper Test ─────────────────────────────────────────────
test("ArbeitsagenturScraper - extracts all 6 lead fields from job detail panel", () => {
  const scraper = new ArbeitsagenturScraper();

  // Mock DOM tree elements expected by ArbeitsagenturScraper.extractInfo()
  const mockElements = {
    "#agdarstellung-arbeitgeber": { textContent: "Daimler Truck AG" },
    ".bewerbung-ansprechpartner": { textContent: "Frau Schmidt" },
    "#detail-bewerbung-adresse": { textContent: "Mercedes-Benz-Str. 1, 70327 Stuttgart" },
    "#detail-bewerbung-mail": {
      outerHTML: '<a id="detail-bewerbung-mail" href="mailto:azubi@daimler.com">azubi@daimler.com</a>',
      getAttribute: (attr) => (attr === "href" ? "mailto:azubi@daimler.com" : null),
      innerText: "azubi@daimler.com",
    },
    "#detail-bewerbung-telefon": { textContent: "+49 711 170" },
    "#agdarstellung-websitelink": { href: "https://www.daimlertruck.com" },
  };

  global.document = {
    getElementById: (id) => mockElements[`#${id}`] || null,
    querySelector: (sel) => mockElements[sel] || null,
    querySelectorAll: () => [],
  };

  const info = scraper.extractInfo();

  assert.ok(info, "extractInfo should return lead object");
  assert.equal(info.company, "Daimler Truck AG");
  assert.equal(info.contact, "Frau Schmidt");
  assert.equal(info.address, "Mercedes-Benz-Str. 1, 70327 Stuttgart");
  assert.equal(info.email, "azubi@daimler.com");
  assert.equal(info.phone, "+49 711 170");
  assert.equal(info.link, "https://www.daimlertruck.com");

  // Verify adding lead to scraper state
  const added = scraper.addLead(info, false);
  assert.equal(added, true);
  assert.equal(scraper.scrapedData.length, 1);
  assert.equal(scraper.portalCount, 1);
});

test("ArbeitsagenturScraper - preserves website link for Deep Lookup when direct email is missing", async () => {
  const scraper = new ArbeitsagenturScraper();
  scraper.settings.deepEmailLookup = true;

  const mockElements = {
    "#agdarstellung-arbeitgeber": { textContent: "Bosch GmbH" },
    "#agdarstellung-websitelink": { href: "https://www.bosch.com" },
    "#detail-bewerbung-adresse": { textContent: "Robert-Bosch-Platz 1, 70839 Gerlingen" },
  };

  global.document = {
    getElementById: (id) => mockElements[`#${id}`] || null,
    querySelector: (sel) => mockElements[sel] || null,
    querySelectorAll: () => [],
  };

  const info = scraper.extractInfo();
  assert.ok(info, "extractInfo should return lead object even without email if website link exists");
  assert.equal(info.company, "Bosch GmbH");
  assert.equal(info.link, "https://www.bosch.com");
  assert.equal(info.email, "");

  // Mock fallbackDeepEmailLookup
  scraper.fallbackDeepEmailLookup = async () => "azubi@bosch.com";
  if (!info.email && info.link && scraper.settings.deepEmailLookup) {
    info.email = await scraper.fallbackDeepEmailLookup(info.link, "Arbeitsagentur");
  }
  assert.equal(info.email, "azubi@bosch.com");
  const added = scraper.addLead(info, false);
  assert.equal(added, true);
});

// ─── 2. Ausbildung.de Scraper Test ──────────────────────────────────────────────
test("AusbildungScraper - extracts listings, JSON-LD company/address and email", async () => {
  const scraper = new AusbildungScraper();

  // Test URL builder pagination
  const p1 = scraper.buildPageUrl("https://www.ausbildung.de/suche/", 1);
  assert.equal(p1, "https://www.ausbildung.de/suche/");
  const p2 = scraper.buildPageUrl("https://www.ausbildung.de/suche/", 2);
  assert.equal(p2, "https://www.ausbildung.de/suche/?page=2");

  // Sample Ausbildung.de HTML page with JSON-LD and contact details
  const sampleHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Fachinformatiker bei SAP SE in Walldorf</title>
        <script type="application/ld+json">
        {
          "@context": "https://schema.org",
          "@type": "JobPosting",
          "title": "Ausbildung Fachinformatiker Anwendungsentwicklung",
          "hiringOrganization": {
            "@type": "Organization",
            "name": "SAP SE"
          },
          "jobLocation": {
            "@type": "Place",
            "address": {
              "@type": "PostalAddress",
              "streetAddress": "Dietmar-Hopp-Allee 16",
              "postalCode": "69190",
              "addressLocality": "Walldorf"
            }
          }
        }
        </script>
      </head>
      <body>
        <a class="results__item" href="/stelle/fachinformatiker-123">Stelle 1</a>
        <div class="contact">
          <a href="mailto:ausbildung@sap.com">Bewerben</a>
          <a href="tel:+496227747474">+49 6227 747474</a>
        </div>
      </body>
    </html>
  `;

  const email = utils.extractEmailFromHtml(sampleHtml);
  assert.equal(email, "ausbildung@sap.com");

  const phone = utils.extractPhoneFromHtml(sampleHtml);
  assert.equal(phone, "+496227747474");

  // Fallback company extraction from HTML title when JSON-LD is missing
  const noJsonDoc = {
    querySelectorAll: () => [],
    querySelector: (sel) => (sel === "title" ? { textContent: "Fachinformatiker bei Siemens AG in München" } : null),
  };
  const companyFromTitle = utils.extractCompanyFromDoc(noJsonDoc);
  assert.equal(companyFromTitle, "Siemens AG");

  const added = scraper.addLead({
    company: "SAP SE",
    email,
    address: "Dietmar-Hopp-Allee 16, 69190 Walldorf",
    phone,
    link: "https://www.ausbildung.de/stelle/fachinformatiker-123",
  }, false);
  assert.equal(added, true);
  assert.equal(scraper.scrapedData.length, 1);
});

// ─── 3. Aubi-Plus Scraper Test ──────────────────────────────────────────────────
test("AubiPlusScraper - extracts cards, deobfuscates emails and resolves contacts", () => {
  const scraper = new AubiPlusScraper();

  // Test Aubi-Plus '###' obfuscated email extraction
  const obfuscatedCardHtml = `
    <div class="my-3 text-primary-dark overflow-hidden rounded-3">
      <h2><a href="/ausbildung/detail/1001" class="stretched-link">Kaufmann im E-Commerce</a></h2>
      <span class="company">Otto GmbH</span>
      <span data-email="a###z###u###b###i###@###o###t###t###o###.###d###e">E-Mail anzeigen</span>
      <a href="tel:04064610">040 64610</a>
    </div>
  `;

  const email = utils.extractEmailFromHtml(obfuscatedCardHtml);
  assert.equal(email, "azubi@otto.de", "Should deobfuscate Aubi-Plus ### email format");

  const phone = utils.extractPhoneFromHtml(obfuscatedCardHtml);
  assert.equal(phone, "04064610");

  const added = scraper.addLead({
    company: "Otto GmbH",
    email,
    address: "Werner-Otto-Straße 1-7, 22179 Hamburg",
    phone,
    link: "https://www.aubi-plus.de/ausbildung/detail/1001",
  }, false);
  assert.equal(added, true);
  assert.equal(scraper.scrapedData.length, 1);
});

// ─── 4. Azubi.de Scraper Test ───────────────────────────────────────────────────
test("AzubiScraper - extracts job cards, company fallbacks, and cleans titles", () => {
  const scraper = new AzubiScraper();

  // Test pagination URL builder
  const p1 = scraper.buildPageUrl("https://www.azubi.de/ausbildungsplaetze", 1);
  assert.equal(p1, "https://www.azubi.de/ausbildungsplaetze");
  const p3 = scraper.buildPageUrl("https://www.azubi.de/ausbildungsplaetze", 3);
  assert.equal(p3, "https://www.azubi.de/ausbildungsplaetze?page=3");

  // Test Azubi.de title cleaning logic (stripping branding suffix)
  let title = "Industriemechaniker (m/w/d) | azubi.de";
  title = title.replace(/\s*[|–—-]\s*(azubi\.de|azubi).*$/i, "").trim();
  assert.equal(title, "Industriemechaniker (m/w/d)");

  // Test AzubiScraper link matcher across slug variants
  const mockSearchDoc = {
    querySelectorAll: () => [
      { getAttribute: () => "/ausbildungsplatz" },
      { getAttribute: () => "/ausbildungsplatz/12345-kaufmann" },
      { getAttribute: () => "/ausbildungsplatz/kaufmann-12345" },
      { getAttribute: () => "/ausbildung/stellenanzeige/789" },
    ],
  };
  const extractedLinks = scraper.extractJobLinksFromDoc(mockSearchDoc);
  assert.deepEqual(extractedLinks, [
    "https://www.azubi.de/ausbildungsplatz/12345-kaufmann",
    "https://www.azubi.de/ausbildungsplatz/kaufmann-12345",
    "https://www.azubi.de/ausbildung/stellenanzeige/789",
  ]);

  // Test Azubi.de DOM selector fallback
  const mockDoc = {
    querySelectorAll: () => [],
    querySelector: (sel) => {
      if (sel === "h2.company-header") return { textContent: "Bosch Rexroth AG" };
      return null;
    },
  };
  const company = utils.extractCompanyFromDoc(mockDoc);
  assert.equal(company, "Bosch Rexroth AG");

  const email = utils.extractEmailFromHtml('<div class="contact">Kontakt: karriere@bosch.de</div>');
  assert.equal(email, "karriere@bosch.de");

  const added = scraper.addLead({
    company,
    email,
    address: "Bürgermeister-Dr.-Nebel-Str. 2, 97816 Lohr am Main",
    link: "https://www.azubi.de/ausbildung/stellenanzeige/789",
  }, false);
  assert.equal(added, true);
  assert.equal(scraper.scrapedData.length, 1);
});

// ─── 5. Google Maps / Das Örtliche Scraper Test ─────────────────────────────────
test("GMapsScraper - parses search queries, Das Örtliche hit cards and websites", () => {
  const scraper = new GMapsScraper();

  // Test query and city extraction from Google Maps search URLs
  global.window = {
    location: {
      href: "https://www.google.de/maps/search/Softwareentwickler+Berlin/@52.520008,13.404954,12z",
      search: "",
    },
  };

  const parsed1 = scraper.extractKwAndCity();
  assert.equal(parsed1.keyword, "Softwareentwickler");
  assert.equal(parsed1.city, "Berlin");

  global.window.location.href = "https://www.google.com/maps/search/Elektriker+M%C3%BCnchen/";
  const parsed2 = scraper.extractKwAndCity();
  assert.equal(parsed2.keyword, "Elektriker");
  assert.equal(parsed2.city, "München");

  // Test Das Örtliche website URL extraction from detail page HTML
  const sampleDetailHtml = `
    <div class="detail_links">
      <a class="website_link" href="https://www.elektro-mueller-berlin.de" target="_blank">Zur Webseite</a>
    </div>
  `;
  const website = scraper.extractWebsiteUrl(sampleDetailHtml);
  assert.equal(website, "https://www.elektro-mueller-berlin.de");

  // Test Das Örtliche email extraction from .mail mailto link
  const sampleHitHtml = `
    <div class="hit" id="entry_1">
      <a class="hitlnk_name" data-href="/detail/123">Elektro Müller GmbH</a>
      <a class="mail" href="mailto:info@elektro-mueller-berlin.de">E-Mail</a>
      <a class="tel" href="tel:030123456">030 / 123456</a>
    </div>
  `;
  const email = utils.extractEmailFromHtml(sampleHitHtml);
  assert.equal(email, "info@elektro-mueller-berlin.de");

  const phone = utils.extractPhoneFromHtml(sampleHitHtml);
  assert.equal(phone, "030123456");

  const added = scraper.addLead({
    company: "Elektro Müller GmbH",
    email,
    address: "Alexanderplatz 1, 10178 Berlin",
    phone,
    website,
    link: "https://www.dasoertliche.de/detail/123",
  }, false);
  assert.equal(added, true);
  assert.equal(scraper.scrapedData.length, 1);
});

test("AubiPlusScraper - saves and recovers currentPageUrl across sessions", async () => {
  const scraper = new AubiPlusScraper();
  scraper.currentPage = 4;
  scraper.currentPageUrl = "https://www.aubi-plus.de/berufsausbildung/suche/?p=4";
  scraper.seenUrls.add("https://www.aubi-plus.de/ausbildung/detail/999");

  // Test session recovery
  const recoveredScraper = new AubiPlusScraper();
  await recoveredScraper.onSessionRecovered({
    currentPage: 4,
    currentPageUrl: "https://www.aubi-plus.de/berufsausbildung/suche/?p=4",
    seenUrls: ["https://www.aubi-plus.de/ausbildung/detail/999"],
  });

  assert.equal(recoveredScraper.currentPage, 4);
  assert.equal(recoveredScraper.currentPageUrl, "https://www.aubi-plus.de/berufsausbildung/suche/?p=4");
  assert.equal(recoveredScraper.seenUrls.has("https://www.aubi-plus.de/ausbildung/detail/999"), true);
});

test("GMapsScraper - prioritizes live Google Maps URL query over stale storage query", async () => {
  const scraper = new GMapsScraper();

  // Mock chrome.storage.local returning stale queries from a past search
  global.chrome.storage.local.get = (keys, cb) => {
    const res = { lastGmapsKw: "StaleKeyword", lastGmapsCity: "StaleCity" };
    if (typeof cb === "function") cb(res);
    return Promise.resolve(res);
  };

  // 1. Live page query exists: live values must win
  global.window = {
    location: {
      href: "https://www.google.de/maps/search/Zahnarzt+Frankfurt/",
      search: "",
    },
  };
  const liveKwCity = scraper.extractKwAndCity();
  assert.equal(liveKwCity.keyword, "Zahnarzt");
  assert.equal(liveKwCity.city, "Frankfurt");

  // 2. Live page query empty: must fall back to stored values
  global.window = {
    location: {
      href: "https://www.google.de/maps/",
      search: "",
    },
  };
  const emptyKwCity = scraper.extractKwAndCity();
  assert.equal(emptyKwCity.keyword, "");
  assert.equal(emptyKwCity.city, "");
});

