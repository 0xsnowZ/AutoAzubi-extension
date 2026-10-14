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
