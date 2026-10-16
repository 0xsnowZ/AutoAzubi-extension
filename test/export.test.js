const test = require("node:test");
const assert = require("node:assert/strict");
const {
  _splitAddress,
  _cleanPhone,
  _deduplicateData,
  _rowToArray,
  _extractUniqueEmails,
  _exportHeaders,
  _sanitizeCsvCell,
} = require("../popup_csv.js");

test("Export - _splitAddress parses German addresses correctly", () => {
  // 3-part with comma: "Street, PLZ, City"
  const t1 = _splitAddress("Musterstraße 12, 10115, Berlin");
  assert.equal(t1.street, "Musterstraße 12");
  assert.equal(t1.plz, "10115");
  assert.equal(t1.city, "Berlin");

  // Standard: "Street, PLZ City"
  const t2 = _splitAddress("Hauptstraße 45, 80331 München");
  assert.equal(t2.street, "Hauptstraße 45");
  assert.equal(t2.plz, "80331");
  assert.equal(t2.city, "München");

  // No comma: "Street PLZ City"
  const t3 = _splitAddress("Kaiserstr. 88 50667 Köln");
  assert.equal(t3.street, "Kaiserstr. 88");
  assert.equal(t3.plz, "50667");
  assert.equal(t3.city, "Köln");

  // PLZ + City only: "PLZ City"
  const t4 = _splitAddress("20095 Hamburg");
  assert.equal(t4.street, "");
  assert.equal(t4.plz, "20095");
  assert.equal(t4.city, "Hamburg");

  // City only (no digits or street markers)
  const t5 = _splitAddress("München");
  assert.equal(t5.street, "");
  assert.equal(t5.plz, "");
  assert.equal(t5.city, "München");

  // Fallback unrecognized (remote / special locations)
  const t6 = _splitAddress("Remote / Deutschlandweit");
  assert.equal(t6.street, "Remote / Deutschlandweit");
  assert.equal(t6.plz, "");
  assert.equal(t6.city, "");
});

test("Export - _sanitizeCsvCell prevents CSV formula injection (CWE-1236)", () => {
  assert.equal(_sanitizeCsvCell("=cmd|' /C calc'!A0"), "'=cmd|' /C calc'!A0");
  assert.equal(_sanitizeCsvCell("+49 123456"), "'+49 123456");
  assert.equal(_sanitizeCsvCell("-50"), "'-50");
  assert.equal(_sanitizeCsvCell("@SUM(1+1)"), "'@SUM(1+1)");
  assert.equal(_sanitizeCsvCell("\talert(1)"), "'\talert(1)");
  assert.equal(_sanitizeCsvCell("Normal Company GmbH"), "Normal Company GmbH");
  assert.equal(_sanitizeCsvCell(""), "");
});

test("Export - _cleanPhone strips prefixes and suffixes", () => {
  assert.equal(_cleanPhone("Tel. 030 1234567"), "030 1234567");
  assert.equal(_cleanPhone("089 987654 Gratis anrufen!"), "089 987654");
  assert.equal(_cleanPhone("Tel. +49 170 12345 Gratis anrufen"), "+49 170 12345");
  assert.equal(_cleanPhone(""), "");
});

test("Export - _deduplicateData removes duplicate emails and company+address", () => {
  const data = [
    { company: "Tech GmbH", email: "info@tech.de", address: "Berlin" },
    { company: "Tech GmbH", email: "info@tech.de", address: "Berlin" }, // exact email dup
    { company: "Tech GmbH", email: "INFO@TECH.DE", address: "Berlin" }, // case-insensitive email dup
    { company: "Handwerk AG", email: "", address: "Musterweg 1, 10115 Berlin" },
    { company: "Handwerk AG", email: "", address: "Musterweg 1, 10115 Berlin" }, // company+addr dup
    { company: "Handwerk AG", email: "", address: "Anderer Weg 2, 20095 Hamburg" }, // different addr
  ];

  const deduped = _deduplicateData(data);
  assert.equal(deduped.length, 3);
  assert.equal(deduped[0].email, "info@tech.de");
  assert.equal(deduped[1].company, "Handwerk AG");
  assert.equal(deduped[2].address, "Anderer Weg 2, 20095 Hamburg");
});

test("Export - _extractUniqueEmails validates and deduplicates emails", () => {
  const data = [
    { email: "user1@example.com" },
    { email: "USER1@EXAMPLE.COM" }, // duplicate
    { email: "user2@domain..com" }, // invalid: consecutive dots
    { email: "user3@sub.domain.de" },
    { email: "invalid-email" },
    { email: "" },
  ];

  const emails = _extractUniqueEmails(data);
  assert.deepEqual(emails, ["user1@example.com", "user3@sub.domain.de"]);
});

test("Export - _rowToArray generates 10 ordered columns matching _exportHeaders", () => {
  assert.equal(_exportHeaders.length, 10);

  const sampleLead = {
    company: "Siemens AG &amp; Co.",
    email: "azubi@siemens.de",
    address: "Werner-von-Siemens-Str. 1, 80333 München",
    contact: "Herr M&uuml;ller",
    website: "https://siemens.com",
    phone: "Tel. 089 12345 Gratis anrufen!",
    source: "Ausbildung.de",
    extractedAt: "2026-10-12T10:00:00Z",
  };

  const row = _rowToArray(sampleLead);
  assert.equal(row.length, 10);
  assert.equal(row[0], "Siemens AG & Co.");
  assert.equal(row[1], "azubi@siemens.de");
  assert.equal(row[2], "Werner-von-Siemens-Str. 1");
  assert.equal(row[3], "80333");
  assert.equal(row[4], "München");
  assert.equal(row[5], "Herr Müller");
  assert.equal(row[6], "https://siemens.com");
  assert.equal(row[7], "089 12345");
  assert.equal(row[8], "Ausbildung.de");
  assert.equal(row[9], "2026-10-12T10:00:00Z");
});
