import test from "node:test";
import assert from "node:assert/strict";
import { AutoAzubiI18n as i18n } from "../src/popup/i18n.js";

test("i18n - all 4 locales are present", () => {
  const locales = Object.keys(i18n);
  assert.deepEqual(locales.sort(), ["ar", "de", "en", "fr"].sort());
});

test("i18n - 100% key parity across all locales", () => {
  const baseKeys = Object.keys(i18n.en).sort();
  assert.equal(baseKeys.length, 108, "Expected 108 keys in English dictionary");

  for (const lang of ["de", "fr", "ar"]) {
    const langKeys = Object.keys(i18n[lang]).sort();
    assert.equal(
      langKeys.length,
      baseKeys.length,
      `Key count mismatch for locale '${lang}': got ${langKeys.length}, expected ${baseKeys.length}`
    );
    assert.deepEqual(
      langKeys,
      baseKeys,
      `Key set difference detected in locale '${lang}'`
    );

    // Verify no empty or whitespace-only translation strings
    for (const key of baseKeys) {
      const val = i18n[lang][key];
      assert.ok(
        val && typeof val === "string" && val.trim().length > 0,
        `Empty translation for key '${key}' in locale '${lang}'`
      );
    }
  }
});
