import test from "node:test";
import assert from "node:assert/strict";
import {
  _splitAddress,
  _cleanPhone,
  _deduplicateData,
  _rowToArray,
  _extractUniqueEmails,
  _exportHeaders,
} from "../src/popup/export.js";

test("Export - _splitAddress parses German addresses correctly", () => {
  const t1 = _splitAddress("Musterstraße 12, 10115, Berlin");
  assert.equal(t1.street, "Musterstraße 12");
  assert.equal(t1.plz, "10115");
  assert.equal(t1.city, "Berlin");

  const t2 = _splitAddress("Hauptstraße 45, 80331 München");
  assert.equal(t2.street, "Hauptstraße 45");
  assert.equal(t2.plz, "80331");
  assert.equal(t2.city, "München");

  const t3 = _splitAddress("Kaiserstr. 88 50667 Köln");
  assert.equal(t3.street, "Kaiserstr. 88");
  assert.equal(t3.plz, "50667");
  assert.equal(t3.city, "Köln");

  const t4 = _splitAddress("20095 Hamburg");
  assert.equal(t4.street, "");
  assert.equal(t4.plz, "20095");
  assert.equal(t4.city, "Hamburg");

  const t5 = _splitAddress("München");
  assert.equal(t5.street, "");
  assert.equal(t5.plz, "");
  assert.equal(t5.city, "München");

  const t6 = _splitAddress("Remote / Deutschlandweit");
  assert.equal(t6.street, "Remote / Deutschlandweit");
  assert.equal(t6.plz, "");
  assert.equal(t6.city, "");

  // 4-digit Swiss and Austrian PLZs + optional country prefix
  const chAddr = _splitAddress("Bahnhofstrasse 10, 8005 Zürich");
  assert.equal(chAddr.street, "Bahnhofstrasse 10");
  assert.equal(chAddr.plz, "8005");
  assert.equal(chAddr.city, "Zürich");

  const atAddr = _splitAddress("Kärntner Ring 5 1010 Wien");
  assert.equal(atAddr.street, "Kärntner Ring 5");
  assert.equal(atAddr.plz, "1010");
  assert.equal(atAddr.city, "Wien");

  const chPrefixed = _splitAddress("CH-8005 Zürich");
  assert.equal(chPrefixed.street, "");
  assert.equal(chPrefixed.plz, "8005");
  assert.equal(chPrefixed.city, "Zürich");

  // Comma-separated PLZ, City; trailing PLZ; and Street, City without PLZ
  assert.deepEqual(_splitAddress("76532, Baden-Baden"), {
    street: "",
    plz: "76532",
    city: "Baden-Baden",
  });
  assert.deepEqual(_splitAddress("Dreieich Plaza 1b, 63303"), {
    street: "Dreieich Plaza 1b",
    plz: "63303",
    city: "",
  });
  assert.deepEqual(_splitAddress("Odenkirchener Straße 201, Mönchengladbach"), {
    street: "Odenkirchener Straße 201",
    plz: "",
    city: "Mönchengladbach",
  });
});

test("Export - _cleanPhone strips prefixes and suffixes", () => {
  assert.equal(_cleanPhone("Tel. 030 1234567"), "030 1234567");
  assert.equal(_cleanPhone("Tel: 030 1234567"), "030 1234567");
  assert.equal(_cleanPhone("Telefon: +49 40 555666"), "+49 40 555666");
  assert.equal(_cleanPhone("089 987654 Gratis anrufen!"), "089 987654");
  assert.equal(_cleanPhone("Tel. +49 170 12345 Gratis anrufen"), "+49 170 12345");
  assert.equal(_cleanPhone(""), "");
});

test("Export - _deduplicateData removes duplicate emails and company+address", () => {
  const data = [
    { company: "Tech GmbH", email: "info@tech.de", address: "Berlin" },
    { company: "Tech GmbH", email: "info@tech.de", address: "Berlin" },
    { company: "Tech GmbH", email: "INFO@TECH.DE", address: "Berlin" },
    { company: "Handwerk AG", email: "", address: "Musterweg 1, 10115 Berlin" },
    { company: "Handwerk AG", email: "", address: "Musterweg 1, 10115 Berlin" },
    { company: "Handwerk AG", email: "", address: "Anderer Weg 2, 20095 Hamburg" },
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
    { email: "USER1@EXAMPLE.COM" },
    { email: "user2@domain..com" },
    { email: "user3@sub.domain.de" },
    { email: "invalid-email" },
    { email: "" },
  ];

  const emails = _extractUniqueEmails(data);
  assert.deepEqual(emails, ["user1@example.com", "user3@sub.domain.de"]);
});

test("Export - _rowToArray generates 11 ordered columns matching _exportHeaders", () => {
  assert.equal(_exportHeaders.length, 11);
  assert.equal(_exportHeaders[1], "Job Title");

  const sampleLead = {
    company: "Siemens AG &amp; Co.",
    jobTitle: "Fachinformatiker &amp; Systemintegration",
    email: "azubi@siemens.de",
    address: "Werner-von-Siemens-Str. 1, 80333 München",
    contact: "Herr M&uuml;ller",
    website: "https://siemens.com",
    phone: "Tel. 089 12345 Gratis anrufen!",
    source: "Ausbildung.de",
    extractedAt: "2026-10-12T10:00:00Z",
  };

  const row = _rowToArray(sampleLead);
  assert.equal(row.length, 11);
  assert.equal(row[0], "Siemens AG & Co.");
  assert.equal(row[1], "Fachinformatiker & Systemintegration");
  assert.equal(row[2], "azubi@siemens.de");
  assert.equal(row[3], "Werner-von-Siemens-Str. 1");
  assert.equal(row[4], "80333");
  assert.equal(row[5], "München");
  assert.equal(row[6], "Herr Müller");
  assert.equal(row[7], "https://siemens.com");
  assert.equal(row[8], "089 12345");
  assert.equal(row[9], "Ausbildung.de");
  assert.equal(row[10], "2026-10-12T10:00:00Z");
});
