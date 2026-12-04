# WebExtension Store Submission Guide (Chrome Web Store & Edge Add-ons)

Use this reference when filling out the Chrome Web Store Developer Dashboard or Microsoft Edge Partner Center listing for **AutoAzubi Extractor**.

---

## 1. Build the Release Package

```bash
npm run package
```

Upload **`dist/autoazubi-extension.zip`**.

---

## 2. Single Purpose Description

> Extract publicly visible apprenticeship and business contact details (company name, email, phone, address, website, contact person) from user-selected German apprenticeship portals and business directory pages into local `.xlsx` workbooks or clipboard lists.

---

## 3. Permission Justifications

### `activeTab`
Used when the user opens the popup and starts an extraction or count check, allowing the extension to inspect and message the active browser tab only upon user interaction.

### `storage`
Stores extracted lead records, active session state (for pause/resume across page navigation), session history snapshots, domain lookup caches, and UI preferences locally in `chrome.storage.local`.

### `scripting`
Used in two user-triggered scenarios:
1. Injecting the local SheetJS workbook exporter (`xlsx.mini.min.js` + `dist/popup_csv.js`) into the active tab when **Auto-Export on Finish** is enabled.
2. On-demand injection of the matching portal content script if the user installed or reloaded the extension while a supported portal tab was already open.

### `host_permissions` (9 scoped patterns)
Needed so content scripts and the background fetch proxy can read listing/detail pages on the 5 supported sources:
- `arbeitsagentur.de`
- `ausbildung.de`
- `aubi-plus.de`
- `azubi.de`
- `dasoertliche.de` and `google.com/maps/*` / `google.de/maps/*` / `maps.google.com/*` / `maps.google.de/*`

### `optional_host_permissions` (`http://*/*`, `https://*/*`)
Requested **only** when the user explicitly toggles **Deep Email Lookup** ON. Because extracted companies each host their own independent website domain (e.g., `firma-beispiel.de`), arbitrary company domains cannot be enumerated statically in advance. All external website fetches go through SSRF protection in `src/background/security.js` (blocking localhost, private IPv4/IPv6 ranges, and unsafe redirects).

### Remote Code Justification
**No remote code is used.** All extension scripts (`dist/*.js`), SheetJS (`xlsx.mini.min.js`), and UI fonts (`fonts/*.woff2`) are bundled locally inside the extension package, and CSP is locked to `script-src 'self'; object-src 'self';`.

---

## 4. Privacy Practices / Data Usage Disclosures

- **Privacy Policy URL**: `https://0xsnowz.github.io/AutoAzubi-extension/docs/privacy-policy.html`
- **Does this extension collect user data?**: **No** (all scraped data and preferences stay strictly in `chrome.storage.local` on the user's device; zero analytics, telemetry, or external server transmission).
- **Limited Use Certification**: Confirm that the extension does not sell, transfer, or use data for creditworthiness/advertising/personalized profiles.

---

## 5. Store Listing Description & Disclaimer

### Short Description (already in `_locales/en/messages.json` — 125 / 132 chars)
> Extract verified company emails and contacts from German apprenticeship portals, Google Maps & DasÖrtliche directly to Excel.

### Detailed Description Snippet
> AutoAzubi Extractor helps recruiters, vocational counselors, and applicants collect publicly available company contact information from supported German apprenticeship portals (Arbeitsagentur, Ausbildung.de, Aubi-Plus.de, Azubi.de) and local business directories (DasÖrtliche & Google Maps) and export clean, deduplicated Excel (`.xlsx`) spreadsheets.
>
> **Privacy-First & Offline Ready**
> - Zero telemetry, zero tracking, zero external backend servers.
> - All extracted leads and preferences remain locally on your device in `chrome.storage.local`.
> - Opt-in Deep Email Lookup only requests website permissions if you enable it.
>
> **Disclaimer:** AutoAzubi Extractor is an independent, open-source productivity tool and is not affiliated with, endorsed by, or officially connected to Google, Bundesagentur für Arbeit, or any listed job portal.

---

## 6. Store Graphic Assets Checklist

- **Extension Icon**: `icons/icon128.png` (`128×128` PNG — verified square)
- **Small Promo Tile**: `docs/assets/promo-small-440x280.jpg` (`440×280` JPEG — included)
- **Marquee Promo Tile**: `docs/assets/promo-marquee-1280x800.jpg` (`1280×800` JPEG — included)
- **Screenshots (Ready to Upload — `1280×800` RGB PNG)**:
  1. `docs/assets/screenshots/01-arbeitsagentur-extraction.png`
  2. `docs/assets/screenshots/02-ausbildung-extraction.png`
  3. `docs/assets/screenshots/03-maps-directory-extraction.png`
  4. `docs/assets/screenshots/04-popup-light-dark.png`
  5. `docs/assets/screenshots/05-excel-export.png`
