import test from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { extractEmailFromHtml } from "../src/core/email.js";
import { extractCompanyFromDoc, extractPhoneFromHtml, extractWebsiteFromDoc } from "../src/core/extractors.js";
import { ArbeitsagenturScraper } from "../src/scrapers/arbeitsagentur.js";
import { AusbildungScraper } from "../src/scrapers/ausbildung.js";
import { AubiPlusScraper } from "../src/scrapers/aubiplus.js";
import { AzubiScraper } from "../src/scrapers/azubi.js";
import { GMapsScraper } from "../src/scrapers/gmaps.js";

global.chrome = {
  runtime: {
    id: "test-extension-id",
    sendMessage: () => Promise.resolve({ success: true, text: "" }),
    onMessage: { addListener: () => {} },
    getURL: (path) => `chrome-extension://test/${path}`,
  },
  storage: {
    local: {
      get: (keys, cb) => (cb ? cb({}) : Promise.resolve({})),
      set: (items, cb) => (cb ? cb() : Promise.resolve()),
      remove: (keys, cb) => (cb ? cb() : Promise.resolve()),
    },
  },
};

test("ArbeitsagenturScraper - extracts all 6 lead fields from job detail panel", () => {
  const scraper = new ArbeitsagenturScraper();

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

  scraper.fallbackDeepEmailLookup = async () => "azubi@bosch.com";
  if (!info.email && info.link && scraper.settings.deepEmailLookup) {
    info.email = await scraper.fallbackDeepEmailLookup(info.link, "Arbeitsagentur");
  }
  assert.equal(info.email, "azubi@bosch.com");

  const added = scraper.addLead(info, false);
  assert.equal(added, true);
});

test("AusbildungScraper - extracts listings, JSON-LD company/address and email", async () => {
  const scraper = new AusbildungScraper();

  const p1 = scraper.buildPageUrl("https://www.ausbildung.de/suche/", 1);
  assert.equal(p1, "https://www.ausbildung.de/suche/");
  const p2 = scraper.buildPageUrl("https://www.ausbildung.de/suche/", 2);
  assert.equal(p2, "https://www.ausbildung.de/suche/?page=2");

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

  const email = extractEmailFromHtml(sampleHtml);
  assert.equal(email, "ausbildung@sap.com");

  const phone = extractPhoneFromHtml(sampleHtml);
  assert.equal(phone, "+496227747474");

  const noJsonDoc = {
    querySelectorAll: () => [],
    querySelector: (sel) => (sel === "title" ? { textContent: "Fachinformatiker bei Siemens AG in München" } : null),
  };
  const companyFromTitle = extractCompanyFromDoc(noJsonDoc);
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

test("AubiPlusScraper - extracts cards, deobfuscates emails and resolves contacts", () => {
  const scraper = new AubiPlusScraper();

  const obfuscatedCardHtml = `
    <div class="my-3 text-primary-dark overflow-hidden rounded-3">
      <h2><a href="/ausbildung/detail/1001" class="stretched-link">Kaufmann im E-Commerce</a></h2>
      <span class="company">Otto GmbH</span>
      <span data-email="a###z###u###b###i###@###o###t###t###o###.###d###e">E-Mail anzeigen</span>
      <a href="tel:04064610">040 64610</a>
    </div>
  `;

  const email = extractEmailFromHtml(obfuscatedCardHtml);
  assert.equal(email, "azubi@otto.de", "Should deobfuscate Aubi-Plus ### email format");

  const phone = extractPhoneFromHtml(obfuscatedCardHtml);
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

test("AzubiScraper - extracts job cards, company fallbacks, and cleans titles", () => {
  const scraper = new AzubiScraper();

  const p1 = scraper.buildPageUrl("https://www.azubi.de/ausbildungsplaetze", 1);
  assert.equal(p1, "https://www.azubi.de/ausbildungsplaetze");
  const p3 = scraper.buildPageUrl("https://www.azubi.de/ausbildungsplaetze", 3);
  assert.equal(p3, "https://www.azubi.de/ausbildungsplaetze?page=3");

  let title = "Industriemechaniker (m/w/d) | azubi.de";
  title = title.replace(/\s*[|–—-]\s*(azubi\.de|azubi).*$/i, "").trim();
  assert.equal(title, "Industriemechaniker (m/w/d)");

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

  const mockDoc = {
    querySelectorAll: () => [],
    querySelector: (sel) => {
      if (sel === "h2.company-header") return { textContent: "Bosch Rexroth AG" };
      return null;
    },
  };
  const company = extractCompanyFromDoc(mockDoc);
  assert.equal(company, "Bosch Rexroth AG");

  const email = extractEmailFromHtml('<div class="contact">Kontakt: karriere@bosch.de</div>');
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

test("GMapsScraper - parses search queries, Das Örtliche hit cards and websites", () => {
  const scraper = new GMapsScraper();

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

  const sampleDetailHtml = `
    <div class="detail_links">
      <a class="website_link" href="https://www.elektro-mueller-berlin.de" target="_blank">Zur Webseite</a>
    </div>
  `;
  const website = scraper.extractWebsiteUrl(sampleDetailHtml);
  assert.equal(website, "https://www.elektro-mueller-berlin.de");

  const sampleHitHtml = `
    <div class="hit" id="entry_1">
      <a class="hitlnk_name" data-href="/detail/123">Elektro Müller GmbH</a>
      <a class="mail" href="mailto:info@elektro-mueller-berlin.de">E-Mail</a>
      <a class="tel" href="tel:030123456">030 / 123456</a>
    </div>
  `;
  const email = extractEmailFromHtml(sampleHitHtml);
  assert.equal(email, "info@elektro-mueller-berlin.de");

  const phone = extractPhoneFromHtml(sampleHitHtml);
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

  global.chrome.storage.local.get = (keys, cb) => {
    const res = { lastGmapsKw: "StaleKeyword", lastGmapsCity: "StaleCity" };
    if (typeof cb === "function") cb(res);
    return Promise.resolve(res);
  };

  global.window = {
    location: {
      href: "https://www.google.de/maps/search/Zahnarzt+Frankfurt/",
      search: "",
    },
  };
  const liveKwCity = scraper.extractKwAndCity();
  assert.equal(liveKwCity.keyword, "Zahnarzt");
  assert.equal(liveKwCity.city, "Frankfurt");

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

test("Regressions - email decoding, website query preservation, GMaps multi-word cities & Arbeitsagentur fields", () => {
  // 1. JSON-LD email, Cloudflare data-cfemail, &#64; entity, %40 mailto, and [ät] obfuscation
  assert.equal(
    extractEmailFromHtml('<script type="application/ld+json">{"hiringOrganization":{"email":"hr@jsonld-demo.de"}}</script>'),
    "hr@jsonld-demo.de"
  );
  // XOR key 0x2a: "jobs@cf-demo.de" encoded
  const cfPlain = "jobs@cf-demo.de";
  const cfHex =
    "2a" +
    Array.from(cfPlain)
      .map((c) => (c.charCodeAt(0) ^ 0x2a).toString(16).padStart(2, "0"))
      .join("");
  assert.equal(extractEmailFromHtml(`<span data-cfemail="${cfHex}">protected</span>`), cfPlain);
  assert.equal(extractEmailFromHtml("<p>Kontakt: ausbildung&#64;entity-demo.de</p>"), "ausbildung@entity-demo.de");
  assert.equal(extractEmailFromHtml('<a href="mailto:bewerbung%40encoded-demo.de">Mail</a>'), "bewerbung@encoded-demo.de");
  assert.equal(extractEmailFromHtml("<p>karriere [ät] sub [dot] firma [dot] de</p>"), "karriere@sub.firma.de");

  // 2. extractWebsiteFromDoc preserves non-tracking query params & skips Cookiebot banner links
  const parsedDoc = parseHTML(`
    <html><body>
      <header><a href="https://www.meinpraktikum.de">MeinPraktikum</a></header>
      <a href="https://consent.cookiebot.com/privacy?utm_source=portal">Cookie</a>
      <a href="https://www.uni-goettingen.de/hinweisdsgvo)">Datenschutz</a>
      <a href="https://www.kmu-betrieb.de/?id=42&utm_campaign=azubi">Zur Website</a>
      <footer><a href="https://www.meinpraktikum.de/impressum">Footer</a></footer>
    </body></html>
  `);
  assert.equal(extractWebsiteFromDoc(parsedDoc.document, "ausbildung.de"), "https://www.kmu-betrieb.de/?id=42");

  // 2b. extractWebsiteFromDoc skips meinpraktikum/header/footer/hinweisdsgvo and strips unbalanced trailing ')'
  const fallbackOnlyDoc = parseHTML(`
    <html><body>
      <nav><a href="https://www.meinpraktikum.de">Portal</a></nav>
      <main>
        <a href="https://www.firma-demo.de/hinweisdsgvo">Datenschutz</a>
        <a href="https://www.firma-demo.de/karriere)">Bewerben</a>
      </main>
    </body></html>
  `);
  assert.equal(extractWebsiteFromDoc(fallbackOnlyDoc.document, "ausbildung.de"), "https://www.firma-demo.de/karriere");

  // 2c. extractPhoneFromHtml skips tel:null / bare +49 / short codes and preserves spaced numbers
  assert.equal(
    extractPhoneFromHtml('<a href="tel:null">Call</a><a href="tel:+49">Prefix</a><a href="tel:+49 89 123456">Phone</a>'),
    "+49 89 123456"
  );
  assert.equal(extractPhoneFromHtml('<a href="tel:089">Area</a><a href="tel:null">Null</a>'), "");

  // 3. GMaps multi-word city prefix parsing & skipping rating spans in DOM cards
  const gmaps = new GMapsScraper();
  assert.deepEqual(gmaps._splitSearchQuery("Fachinformatiker Bad Homburg"), {
    keyword: "Fachinformatiker",
    city: "Bad Homburg",
  });

  const mapsCardDoc = parseHTML(`
    <div role="article">
      <a class="hfpxzc" aria-label="Elektro Nord GmbH" href="/maps/place/Elektro+Nord/"></a>
      <div class="W4Efsd"><span>4,8</span><span>(34)</span><span>Elektriker</span></div>
      <div class="W4Efsd"><span>Am Bahnhof 5, 10115 Berlin</span></div>
    </div>
  `);
  const cardData = gmaps.extractGoogleMapsCardData(mapsCardDoc.document.querySelector('[role="article"]'));
  assert.equal(cardData.address, "Am Bahnhof 5, 10115 Berlin");

  // 4. Arbeitsagentur prepositional street detection & no jobTitle-in-company collision
  const aa = new ArbeitsagenturScraper();
  const aaDoc = parseHTML(`
    <html><body>
      <h1 id="detail-kopfbereich-titel">Mechatroniker (m/w/d)</h1>
      <div id="detail-bewerbung-adresse">Tech GmbH<br>Am Bahnhof 5<br>10115 Berlin</div>
      <a id="detail-bewerbung-mail" href="mailto:jobs@tech-demo.de">jobs@tech-demo.de</a>
    </body></html>
  `);
  const prevDoc = global.document;
  try {
    global.document = aaDoc.document;
    const extracted = aa.extractInfo();
    assert.equal(extracted.company, "Tech GmbH");
    assert.equal(extracted.contact, "");
    assert.equal(extracted.address, "Am Bahnhof 5, 10115 Berlin");
    assert.equal(extracted.jobTitle, "Mechatroniker (m/w/d)");
  } finally {
    global.document = prevDoc;
  }
});
