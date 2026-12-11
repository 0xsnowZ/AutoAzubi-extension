import test from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { extractEmailFromHtml } from "../src/core/email.js";
import {
  extractAddressFromDoc,
  extractCompanyFromDoc,
  extractPhoneFromHtml,
  extractWebsiteFromDoc,
  normalizePhoneCandidate,
} from "../src/core/extractors.js";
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

test("Regressions - Arbeitsagentur company/street/website/phone/mailto & async SPA card swap", async () => {
  const aa = new ArbeitsagenturScraper();
  const prevDoc = global.document;
  try {
    // 1. Company name containing 'str'/'tor' + digits must not be misclassified as street,
    //    encoded mailto (%40) must decode, label phone ("Telefon") must be rejected, and noisy links skipped.
    const edgeDoc = parseHTML(`
      <html><body>
        <h1 id="detail-kopfbereich-titel">Koch (m/w/d)</h1>
        <div id="detail-bewerbung-adresse">Gastro 24 GmbH<br>Motorweg 10<br>10115 Berlin<br>Deutschland</div>
        <a id="detail-bewerbung-mail" href="mailto:bewerbung%40gastro24-demo.de">Mail</a>
        <div id="detail-bewerbung-telefon-label">Telefon</div>
        <div class="detail-bewerbung">
          <a href="https://www.arbeitsagentur.de/hinweisdsgvo">Datenschutz</a>
          <a href="https://www.facebook.com/gastro24">Facebook</a>
          <a href="https://www.gastro24-demo.de/?utm_source=ba">Website</a>
        </div>
      </body></html>
    `);
    global.document = edgeDoc.document;
    const extracted = aa.extractInfo();
    assert.equal(extracted.company, "Gastro 24 GmbH");
    assert.equal(extracted.address, "Motorweg 10, 10115 Berlin");
    assert.equal(extracted.email, "bewerbung@gastro24-demo.de");
    assert.equal(extracted.phone, "");
    assert.equal(extracted.link, "https://www.gastro24-demo.de");
    assert.equal(extracted.jobTitle, "Koch (m/w/d)");

    // 2. Active-card fallback does not copy jobTitle into company
    const titleOnlyDoc = parseHTML(`
      <html><body>
        <div id="ergebnisliste-item-0" class="active">
          <h2>Bürokaufmann (m/w/d)</h2>
        </div>
        <div id="detail-kopfbereich-titel">Bürokaufmann (m/w/d)</div>
        <a id="detail-bewerbung-mail" href="mailto:hr@buero-demo.de">Mail</a>
      </body></html>
    `);
    global.document = titleOnlyDoc.document;
    const fallbackRes = aa.extractInfo();
    assert.equal(fallbackRes.company, "Unknown");
    assert.equal(fallbackRes.jobTitle, "Bürokaufmann (m/w/d)");

    // 3. Async SPA panel update on card 1 does not read stale card 0 email
    const spaParsed = parseHTML(`
      <html><body>
        <div id="ergebnisliste-item-0">Card 0</div>
        <div id="ergebnisliste-item-1">Card 1</div>
        <h1 id="detail-kopfbereich-titel">Role 0</h1>
        <div id="agdarstellung-arbeitgeber">Alpha GmbH</div>
        <a id="detail-bewerbung-mail" href="mailto:jobs@alpha-demo.de">jobs@alpha-demo.de</a>
      </body></html>
    `);
    const { document: spaDoc, window: spaWin } = spaParsed;
    global.document = spaDoc;
    const prevMO = global.MutationObserver;
    global.MutationObserver = spaWin.MutationObserver;
    spaDoc.getElementById("ergebnisliste-item-1").addEventListener("click", () => {
      setTimeout(() => {
        spaDoc.getElementById("detail-kopfbereich-titel").textContent = "Role 1";
        spaDoc.getElementById("agdarstellung-arbeitgeber").textContent = "Beta GmbH";
        const mailEl = spaDoc.getElementById("detail-bewerbung-mail");
        mailEl.setAttribute("href", "mailto:jobs@beta-demo.de");
        mailEl.textContent = "jobs@beta-demo.de";
      }, 35);
    });
    const spaScraper = new ArbeitsagenturScraper();
    spaScraper.filtersApplied = true;
    try {
      await spaScraper.start(2, true, 51);
      assert.deepEqual(
        spaScraper.scrapedData.map((d) => ({ company: d.company, email: d.email })),
        [
          { company: "Alpha GmbH", email: "jobs@alpha-demo.de" },
          { company: "Beta GmbH", email: "jobs@beta-demo.de" },
        ]
      );

      // 4. Skipped cards without email/address and concurrent deep lookups do not stall 6s/card sequentially
      const fastParsed = parseHTML(`
        <html><body>
          <div id="ergebnisliste-item-0">Card 0</div>
          <div id="ergebnisliste-item-1">Card 1</div>
          <div id="ergebnisliste-item-2">Card 2</div>
          <div id="ergebnisliste-item-3">Card 3</div>
          <h1 id="detail-kopfbereich-titel">BA Job 0</h1>
          <div id="agdarstellung-arbeitgeber">NoContact GmbH</div>
          <div id="detail-beschreibung-text-container">Stelle betreut durch die BA Referenznr: 100</div>
        </body></html>
      `);
      const { document: fastDoc, window: fastWin } = fastParsed;
      global.document = fastDoc;
      global.MutationObserver = fastWin.MutationObserver;
      const sites = [
        { role: "Role 1", emp: "Firma Eins GmbH", web: "https://eins-demo.de", email: "jobs@eins-demo.de" },
        { role: "Role 2", emp: "Firma Zwei GmbH", web: "https://zwei-demo.de", email: "jobs@zwei-demo.de" },
        { role: "Role 3", emp: "Firma Drei GmbH", web: "https://drei-demo.de", email: "jobs@drei-demo.de" },
      ];
      sites.forEach((s, idx) => {
        fastDoc.getElementById(`ergebnisliste-item-${idx + 1}`).addEventListener("click", () => {
          fastDoc.getElementById("detail-kopfbereich-titel").textContent = s.role;
          fastDoc.getElementById("agdarstellung-arbeitgeber").textContent = s.emp;
          fastDoc.getElementById("detail-beschreibung-text-container").textContent = `Beschreibung ${idx + 1}`;
          let webEl = fastDoc.getElementById("agdarstellung-websitelink");
          if (!webEl) {
            webEl = fastDoc.createElement("a");
            webEl.id = "agdarstellung-websitelink";
            fastDoc.body.appendChild(webEl);
          }
          webEl.setAttribute("href", s.web);
        });
      });

      const fastScraper = new ArbeitsagenturScraper();
      fastScraper.filtersApplied = true;
      fastScraper.settings.deepEmailLookup = true;
      let maxInflight = 0;
      let inflight = 0;
      fastScraper.fallbackDeepEmailLookup = async (url) => {
        inflight++;
        if (inflight > maxInflight) maxInflight = inflight;
        await new Promise((r) => setTimeout(r, 120));
        inflight--;
        const hit = sites.find((s) => s.web === url);
        return hit ? hit.email : "";
      };

      const startedAt = Date.now();
      await fastScraper.start(3, true, 52);
      const elapsedMs = Date.now() - startedAt;

      assert.equal(fastScraper.scrapedData.length, 3);
      assert.ok(maxInflight >= 2, `Expected concurrent deep lookups, saw maxInflight=${maxInflight}`);
      assert.ok(elapsedMs < 900, `Expected skipped + 3 deep-lookup cards to finish fast (<900ms), took ${elapsedMs}ms`);

      // 5. getCardElements ignores sub-elements like ergebnisliste-item-0-titel / -merkzettel
      const nestedDoc = parseHTML(`
        <ul>
          <li id="ergebnisliste-item-0"><a id="ergebnisliste-item-0-titel">Job 0</a><button id="ergebnisliste-item-0-merkzettel">Save</button></li>
          <li id="ergebnisliste-item-1"><a id="ergebnisliste-item-1-titel">Job 1</a></li>
        </ul>
      `);
      global.document = nestedDoc.document;
      assert.deepEqual(
        fastScraper.getCardElements().map((el) => el.id),
        ["ergebnisliste-item-0", "ergebnisliste-item-1"]
      );

      // 6. Sync URL change + cleared panel spinner + staggered contact render must still extract email
      const routerParsed = parseHTML(`
        <html><body>
          <div id="ergebnisliste-item-0">Card 0</div>
          <div id="ergebnisliste-item-1">Card 1</div>
          <h1 id="detail-kopfbereich-titel">Role 0</h1>
          <div id="agdarstellung-arbeitgeber">First GmbH</div>
          <a id="detail-bewerbung-mail" href="mailto:first@first-demo.de">first@first-demo.de</a>
        </body></html>
      `);
      const { document: rDoc, window: rWin } = routerParsed;
      const prevWindow = global.window;
      global.document = rDoc;
      global.window = { location: { href: "https://www.arbeitsagentur.de/jobsuche/suche?id=0" } };
      global.MutationObserver = rWin.MutationObserver;
      rDoc.getElementById("ergebnisliste-item-1").addEventListener("click", () => {
        // Immediate router URL change & cleared loading state
        global.window.location.href = "https://www.arbeitsagentur.de/jobsuche/suche?id=1";
        rDoc.getElementById("detail-kopfbereich-titel").textContent = "";
        rDoc.getElementById("agdarstellung-arbeitgeber").textContent = "";
        const oldMail = rDoc.getElementById("detail-bewerbung-mail");
        if (oldMail) oldMail.remove();
        // Stage 1: Title arrives first at 40ms
        setTimeout(() => {
          rDoc.getElementById("detail-kopfbereich-titel").textContent = "Role 1";
          rDoc.getElementById("agdarstellung-arbeitgeber").textContent = "Second GmbH";
        }, 40);
        // Stage 2: Contact block arrives later at 110ms
        setTimeout(() => {
          const m = rDoc.createElement("a");
          m.id = "detail-bewerbung-mail";
          m.setAttribute("href", "mailto:jobs@second-demo.de");
          m.textContent = "jobs@second-demo.de";
          rDoc.body.appendChild(m);
        }, 110);
      });
      const staggeredScraper = new ArbeitsagenturScraper();
      staggeredScraper.filtersApplied = true;
      try {
        await staggeredScraper.start(2, true, 53);
        assert.deepEqual(
          staggeredScraper.scrapedData.map((d) => ({ company: d.company, email: d.email })),
          [
            { company: "First GmbH", email: "first@first-demo.de" },
            { company: "Second GmbH", email: "jobs@second-demo.de" },
          ]
        );
      } finally {
        global.window = prevWindow;
      }
      // 7. Compound street names ('Boschstr. 12'), district lines ('Lohra'), repeated contact name,
      //    and 'Das Wichtigste im Überblick' heading guard
      const sheetEdgeDoc = parseHTML(`
        <html><body>
          <h1 id="detail-kopfbereich-titel">Mechatroniker (m/w/d)</h1>
          <div id="detail-bewerbung-adresse">Günther Kältetechnik GmbH<br>Boschstr. 12<br>73655 Plüderhausen</div>
          <a id="detail-bewerbung-mail" href="mailto:mail@kaelteguenther.de">Mail</a>
        </body></html>
      `);
      global.document = sheetEdgeDoc.document;
      const boschRes = aa.extractInfo();
      assert.equal(boschRes.company, "Günther Kältetechnik GmbH");
      assert.equal(boschRes.contact, "");
      assert.equal(boschRes.address, "Boschstr. 12, 73655 Plüderhausen");

      const districtAndDupDoc = parseHTML(`
        <html><body>
          <h1 id="detail-kopfbereich-titel">Mechatroniker</h1>
          <div id="detail-bewerbung-adresse">HOF GmbH<br>Lohra<br>Ludwig-Rinn-Str. 1-3<br>35102 Lohra</div>
          <a id="detail-bewerbung-mail" href="mailto:jobs@hof-demo.de">Mail</a>
        </body></html>
      `);
      global.document = districtAndDupDoc.document;
      const lohraRes = aa.extractInfo();
      assert.equal(lohraRes.contact, "");
      assert.equal(lohraRes.address, "Lohra, Ludwig-Rinn-Str. 1-3, 35102 Lohra");

      const headingLeakDoc = parseHTML(`
        <html><body>
          <div id="ergebnisliste-item-0" class="active"><div class="arbeitgeber">Uniklinik Freiburg</div></div>
          <div id="detail-kopfbereich"><h2>Das Wichtigste im Überblick</h2><h1 id="detail-kopfbereich-titel">Azubi</h1></div>
          <div id="detail-bewerbung-adresse">Uniklinik GmbH<br>Herr Uwe Stetter Uwe Stetter - Produktionsleiter<br>Ring 1<br>79106 Freiburg</div>
          <a id="detail-bewerbung-mail" href="mailto:hr@uniklinik-demo.de">Mail</a>
        </body></html>
      `);
      global.document = headingLeakDoc.document;
      const dupRes = aa.extractInfo();
      assert.equal(dupRes.contact, "Herr Uwe Stetter - Produktionsleiter");

      const noAddrHeadingDoc = parseHTML(`
        <html><body>
          <div id="ergebnisliste-item-0" class="active"><div class="arbeitgeber">Uniklinik Freiburg</div></div>
          <div id="detail-kopfbereich"><h2>Das Wichtigste im Überblick</h2><h1 id="detail-kopfbereich-titel">Azubi</h1></div>
          <a id="detail-bewerbung-mail" href="mailto:hr@uniklinik-demo.de">Mail</a>
        </body></html>
      `);
      global.document = noAddrHeadingDoc.document;
      const rescueRes = aa.extractInfo();
      assert.equal(rescueRes.company, "Uniklinik Freiburg");
    } finally {
      global.MutationObserver = prevMO;
    }
  } finally {
    global.document = prevDoc;
  }
});

test("Regressions - Azubi trailing-slash links, AubiPlus phone/resume/contact & Azubi/Ausbildung reset", async () => {
  // 1. Azubi link regex handles trailing slashes & hash fragments, and reset() clears SPA state
  const azubi = new AzubiScraper();
  const linkDoc = parseHTML(`
    <a href="https://www.azubi.de/ausbildungsplatz/12345-elektroniker/">Link 1</a>
    <a href="/ausbildung/stellenanzeige/999/#bewerbung">Link 2</a>
    <a href="/ausbildungsplatz/">Invalid root</a>
  `);
  assert.deepEqual(azubi.extractJobLinksFromDoc(linkDoc.document), [
    "https://www.azubi.de/ausbildungsplatz/12345-elektroniker/",
    "https://www.azubi.de/ausbildung/stellenanzeige/999/",
  ]);
  azubi.baseUrl = "https://www.azubi.de/old";
  azubi.page = 5;
  azubi.processedLinks.add("https://www.azubi.de/ausbildungsplatz/12345-elektroniker");
  azubi.dryPageCount = 3;
  azubi.reset();
  assert.equal(azubi.baseUrl, "");
  assert.equal(azubi.page, 1);
  assert.equal(azubi.processedLinks.size, 0);
  assert.equal(azubi.dryPageCount, 0);

  const ausb = new AusbildungScraper();
  ausb.baseUrl = "https://www.ausbildung.de/old";
  ausb.page = 4;
  ausb.processedLinks.add("https://www.ausbildung.de/stellen/abc");
  ausb.reset();
  assert.equal(ausb.baseUrl, "");
  assert.equal(ausb.page, 1);
  assert.equal(ausb.processedLinks.size, 0);

  // 2. Shared extractAddressFromDoc rejects '[class*="ort"]' false-positive classes (e.g., support/report)
  const noiseAddrDoc = parseHTML(`<div class="support-banner">Support erreichen</div><p class="report-note">Meldung</p>`);
  assert.equal(extractAddressFromDoc(noiseAddrDoc.document), "");

  // 3. AubiPlus phone placeholder validation + normalizePhoneCandidate
  assert.equal(normalizePhoneCandidate("Telefon: -"), "");
  assert.equal(normalizePhoneCandidate("k. A."), "");
  assert.equal(normalizePhoneCandidate("Tel.: +49 40 555666"), "+49 40 555666");

  // 4. AubiPlus failed mid-run resume fetch does not silently fall back to page 1
  const aubi = new AubiPlusScraper();
  aubi.currentPage = 3;
  aubi.currentPageUrl = "https://www.aubi-plus.de/suche?page=3";
  const prevFetch = global.fetch;
  global.fetch = async () => ({ ok: false, status: 503 });
  try {
    await aubi.start(5, false, 61, { _isResuming: true });
    assert.equal(aubi.scrapedData.length, 0);
  } finally {
    global.fetch = prevFetch;
  }
});

test("Regressions - GMaps kw/ci parsing, extractWebsiteUrl domain filtering, hit offset & panel safety", async () => {
  const scraper = new GMapsScraper();

  // 1. Direct dasoertliche.de/?kw=...&ci=... and Maps ?q=... parsing
  const prevWindow = global.window;
  const prevDoc = global.document;
  try {
    global.window = {
      location: {
        href: "https://www.dasoertliche.de/?kw=B%C3%A4cker&ci=K%C3%B6ln",
        search: "?kw=B%C3%A4cker&ci=K%C3%B6ln",
        pathname: "/",
      },
    };
    assert.deepEqual(scraper.extractKwAndCity(), { keyword: "Bäcker", city: "Köln" });

    global.window = {
      location: {
        href: "https://maps.google.de/?q=Elektriker+Hamburg",
        search: "?q=Elektriker+Hamburg",
        pathname: "/",
      },
    };
    assert.deepEqual(scraper.extractKwAndCity(), { keyword: "Elektriker", city: "Hamburg" });

    // 2. extractWebsiteUrl skips facebook/maps/cookie links in .detail and finds company site
    const noisyDetail = `
      <div class="detail">
        <a href="https://consent.cookiebot.com/privacy">Privacy</a>
        <a href="https://www.google.com/maps/dir/52,13">Route</a>
        <a href="https://www.facebook.com/handwerk-nord">Facebook</a>
        <a href="https://www.handwerk-nord-demo.de/?utm_source=dasoertliche">Zur Webseite</a>
      </div>
    `;
    assert.equal(scraper.extractWebsiteUrl(noisyDetail), "https://www.handwerk-nord-demo.de");

    // 3. processHit extracts inline website alongside inline email and strips 'Tel:' prefix
    const hitDoc = parseHTML(`
      <div class="hit">
        <a class="hitlnk_name" href="/detail/1">Metallbau Demo GmbH</a>
        <address>Hauptstr. 5, 10115 Berlin</address>
        <div class="phoneblock">Tel: 030 987654</div>
        <a class="hitlnk_www" href="https://www.metallbau-demo.de">Website</a>
        <a class="mail" href="mailto:info@metallbau-demo.de">Mail</a>
      </div>
    `);
    scraper.isScraping = true;
    scraper.targetLimit = 5;
    await scraper.processHit(hitDoc.document.querySelector(".hit"));
    assert.equal(scraper.scrapedData.length, 1);
    assert.equal(scraper.scrapedData[0].website, "https://www.metallbau-demo.de");
    assert.equal(scraper.scrapedData[0].phone, "030 987654");

    // 4. Google Maps panel mismatch guard ignores stale panel heading
    const staleDom = parseHTML(`
      <html><body>
        <h1 class="DUwDvf">Old Company GmbH</h1>
        <a data-item-id="authority" href="https://old-company.de">Web</a>
        <div role="feed">
          <div role="article">
            <a class="hfpxzc" aria-label="New Company GmbH" href="/maps/place/New/"></a>
          </div>
        </div>
      </body></html>
    `);
    global.document = staleDom.document;
    global.window = staleDom.window;
    const gmaps2 = new GMapsScraper();
    gmaps2.isScraping = true;
    gmaps2.targetLimit = 5;
    const found = await gmaps2.scrapeGoogleMapsDom();
    assert.equal(found, 0);
    assert.equal(gmaps2.scrapedData.length, 0);
  } finally {
    global.window = prevWindow;
    global.document = prevDoc;
  }
});
