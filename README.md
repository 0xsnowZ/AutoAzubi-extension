<p align="center">
  <img src="icons/icon128.png" alt="AutoAzubi Logo" width="80" />
</p>

<h1 align="center">AutoAzubi Extractor</h1>

<p align="center">
  <strong>Automated Ausbildung & business lead extraction from Germany's top apprenticeship portals and Google Maps.</strong><br />
  Built for recruiters, career advisors, and outreach teams to extract company contacts and emails into formatted Excel workbooks.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/manifest-v3-blue?style=flat-square" alt="Manifest V3" />
  <img src="https://img.shields.io/badge/version-1.1-green?style=flat-square" alt="Version 1.1" />
  <img src="https://img.shields.io/badge/languages-EN%20%7C%20DE%20%7C%20FR%20%7C%20AR-orange?style=flat-square" alt="Languages" />
  <img src="https://img.shields.io/badge/license-MIT-lightgrey?style=flat-square" alt="License" />
</p>

---

## ✨ Key Features

- **Multi-portal scraping** — Extract from 5 German job & business portals in one extension
- **Smart email discovery** — 9 regex strategies + Impressum/Kontakt crawling fallback for hard-to-find emails
- **Automatic pagination** — URL-based background pagination for ausbildung.de and azubi.de, with live DOM fallbacks
- **Deduplication** — Duplicate emails and duplicate company+address pairs are automatically filtered
- **Real-time dashboard** — Progress ring, elapsed time, scraping speed (leads/min), and real-time ETA
- **Pause & resume** — Pause mid-scrape and resume from the exact position across tab reloads
- **Multilingual UI** — Full English, German, French, and Arabic (RTL) localization
- **Theming** — Dark mode, light mode, and system auto-detection
- **Excel Export** — Download formatted `.xlsx` workbooks via SheetJS, plus 1-click email list copy
- **Session History** — Keep logs of previous extraction runs and re-download datasets anytime
- **State persistence** — Scraped data is stored in `chrome.storage.local` and survives popup close/reopen

---

## 🌐 Supported Portals

| Portal | Data Extracted | Pagination |
| --- | --- | --- |
| [Arbeitsagentur.de](https://www.arbeitsagentur.de) | Company, email, phone, address, contact person, salutation | Automatic ("Load more") |
| [Ausbildung.de](https://www.ausbildung.de) | Company, email, address, listing URL | Automatic (`?page=N`) |
| [Aubi-Plus.de](https://www.aubi-plus.de) | Company, email, phone, address | Automatic |
| [Azubi.de](https://www.azubi.de) | Company, email, phone, address, listing URL | Automatic (`?page=N`) |
| [DasÖrtliche.de](https://www.dasoertliche.de) | Company, email, phone, address, website | Via Google Maps tab |

> **Note:** Ausbildung.de and Azubi.de only collect listings with a publicly visible email address.

---

## 📦 Installation

### Quick Install (No Build Required)

1. Download or clone this repository (prebuilt bundles in `dist/` are already included)
2. Open `chrome://extensions/` in Chrome (or any Chromium-based browser)
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked** and select the downloaded/cloned repository folder
5. The AutoAzubi icon will appear in your toolbar — you're ready to go

### Development Build (Optional)

- Requires **Node.js 18+ & npm** only if you modify files in `src/` or want to run the test suite:
  ```bash
  npm install
  npm run build
  npm test
  ```

> Tip: For development, run `npm run watch` to rebuild `dist/` automatically on edits, and `npm run package` to generate a clean `dist/autoazubi-extension.zip` archive for Web Store submission.

---

## 🚀 Quick Start

1. Click the **AutoAzubi** icon in your toolbar
2. Choose a portal from the **Open Portal** section (or use the **Google Maps** tab for business directory searches)
3. Navigate to a search results page on the portal
4. Set your **Extraction Limit** (default: 50)
5. Click **Start Extraction**
6. When finished, click **Excel** to download your formatted `.xlsx` workbook (or **Copy Emails** for clipboard export)

### Per-Portal Usage

<details>
<summary><strong>Arbeitsagentur.de</strong></summary>

1. Click **Arbeitsagentur** to open the job search page
2. Navigate to an Ausbildung search results page
3. Click **Count Offers** to see available results
4. Set your extraction limit and click **Start Extraction**
5. If a CAPTCHA appears, solve it manually — the scraper resumes automatically
6. Export your results when complete

</details>

<details>
<summary><strong>Ausbildung.de</strong></summary>

1. Click **Ausbildung.de** to open the portal
2. Search for a job title, location, or category
3. Set your extraction limit and click **Start Extraction**
4. The extension fetches each detail page in the background and paginates automatically
5. Export your results when complete

</details>

<details>
<summary><strong>Aubi-Plus.de</strong></summary>

1. Click **Aubi-Plus.de** to open the portal
2. Navigate to a search results page
3. Click **Start Extraction** — pagination is handled automatically
4. Export your results when complete

</details>

<details>
<summary><strong>Azubi.de</strong></summary>

1. Click **Azubi.de** to open `https://www.azubi.de/ausbildungsplatz`
2. Use the site's search and filters to narrow results
3. Set your extraction limit and click **Start Extraction**
4. The extension fetches each detail page and paginates automatically
5. Export your results when complete

</details>

<details>
<summary><strong>Google Maps / DasÖrtliche (Business Directory)</strong></summary>

1. Switch to the **Google Maps** tab in the popup
2. Enter a **keyword** (industry/business type) and a **city or location**
3. Click **Search on Google Maps** — a DasÖrtliche search opens in a new tab
4. Return to the extension popup and click **Start Extraction**

**Multi-step email extraction:**

1. Checks the DasÖrtliche detail page for email (9 extraction patterns including obfuscated and encoded emails)
2. If no email is found, extracts the company's website URL
3. Crawls `/impressum`, `/kontakt`, and `/imprint` pages (German law requires contact info in the Impressum)
4. Only saves businesses where an email was successfully found

**Suggested search keywords:**

| Industry | Keywords |
| --- | --- |
| IT / Tech | `Softwareentwicklung`, `IT-Unternehmen`, `EDV`, `Systemhaus`, `Webdesign` |
| SHK / HVAC | `SHK`, `Sanitär`, `Heizungsbau`, `Klempner`, `Haustechnik`, `Installateur` |

> **Tip:** Industries where businesses regularly publish emails (e.g. medical practices, care facilities) yield faster results. The Impressum crawling fallback significantly increases coverage for industries with lower email publication rates.

</details>

---

## 🎮 Controls

| Control | Description |
| --- | --- |
| **Start Extraction** | Begin scraping up to the configured per-run extraction limit (new leads in this run) |
| **Count Offers** | Count total available results on the current page |
| **Pause** | Pause after the current item — resume from the exact position |
| **Resume** | Continue scraping from where it was paused |
| **Stop** | Stop scraping and keep all collected data |
| **Reset** | Clear all collected data (with confirmation dialog) |
| **Excel Export** | Download all scraped data as a clean, deduplicated `.xlsx` file |
| **Copy Emails** | One-click copy of all extracted, unique email addresses formatted as `email1@corp.de, email2@corp.de` |

---

## 📄 Export Output

Exported workbooks are named `autoazubi_leads_YYYY-MM-DD.xlsx` (sheet: `AutoAzubi Leads`) with the following schema:

| Column | Field | Source |
| --- | --- | --- |
| A | Company Name | All portals |
| B | Job Title | Job portals & Maps queries |
| C | Email | All portals |
| D | Street | All portals |
| E | PLZ | All portals |
| F | City | All portals |
| G | Contact Person | Arbeitsagentur, Aubi-Plus.de |
| H | Website | Website or Listing URL (all portals) |
| I | Telephone | DasÖrtliche, Aubi-Plus.de |
| J | Source Portal | All portals |
| K | Extracted Date | All portals |

**Deduplication rules:**
- Entries with email → deduplicated by email (case-insensitive)
- Entries without email → deduplicated by company name + address

---

## ⚙️ Settings

| Setting | Description |
| --- | --- |
| **Captcha Sound** | Plays an audio alert every 4 seconds when a CAPTCHA is detected on Arbeitsagentur |
| **Finish Sound** | Plays an audio alert when scraping completes |
| **Auto-Export on Finish** | Automatically triggers Excel (.xlsx) download upon reaching target limit |
| **Deep Email Lookup** | Discovers company websites and crawls Impressum/Kontakt pages for emails (also used by Google Maps DOM fallback). Requests dynamic host permissions at runtime via `chrome.permissions.request()` |

---

## 🌍 Localization

The popup UI supports **English**, **German (Deutsch)**, **French (Français)**, and **Arabic (العربية with full RTL layout)**. Toggle between languages in the Settings accordion dropdown or quick language buttons.

---

## 🗂️ Project Structure

```
autoAzubi/
├── manifest.json             # Chrome extension manifest (MV3) pointing to dist/*.js
├── _locales/                 # Localized store name & description (en, de, fr, ar)
├── popup.html                # Popup UI layout (Jobs, Google Maps, History tabs)
├── styles.css                # Design system (dark/light themes, animations)
├── xlsx.mini.min.js          # Vendor SheetJS mini bundle for Excel workbook creation
├── captcha.mp3               # CAPTCHA detection alert sound
├── finished.mp3              # Scraping completion sound
├── icons/                    # Extension icons (crisp 16/32px toolbar PNGs + logo-16.svg, original 48/128px PNGs) & hero SVG
├── scripts/
│   └── build.mjs             # esbuild bundler compiling src/ into dist/
├── src/
│   ├── core/                 # Shared ES modules (BaseScraper, DOM, email, crawler, storage, messaging)
│   ├── background/           # Service worker & SSRF/redirect URL validator
│   ├── scrapers/             # Portal scrapers (Arbeitsagentur, Ausbildung, Aubi-Plus, Azubi, GMaps)
│   └── popup/                # Modular popup UI, state helpers, export, history, i18n, metrics, onboarding
├── dist/                     # Bundled browser scripts generated by `npm run build`
└── test/                     # Node native tests (`npm test`) + anonymized HTML fixtures (`test/fixtures/`)
```

---

## 🔧 Technical Details

<details>
<summary><strong>Architecture & Implementation Notes</strong></summary>

| Area | Details |
| --- | --- |
| **Unified Base Scraper** | All scrapers extend `BaseScraper` in `src/core/base_scraper.js`, providing centralized session recovery, pause/resume loops, concurrency guards, email deduplication, and atomic progress broadcasts |
| **Pagination** | Ausbildung.de and Azubi.de use URL-based pagination (`?page=N`) — pages are fetched directly via `fetch()` with session cookies, no DOM interaction required |
| **Email extraction** | 9 regex strategies on raw HTML: plain text, obfuscated (`[at]`, `(dot)`), entity-encoded, `data-email` attributes, and `onclick`-embedded patterns. Avoids `DOMParser` to prevent `mailto:` links resolving to `chrome-extension://` URLs |
| **Impressum crawling** | When no email is found on job cards or directory pages, optional Deep Email Lookup crawls company websites (`/impressum`, `/kontakt`) with a 5-second timeout |
| **Address extraction** | Uses JSON-LD structured data (`application/ld+json`) as primary source, with DOM selector fallbacks |
| **Request throttling** | 100 ms between detail page fetches, 200 ms between list pages — network round-trip provides additional natural throttling |
| **Fetch timeout** | External website fetches abort after 5 seconds to prevent blocking on slow or unresponsive sites |
| **State persistence** | All scraped data is stored in `chrome.storage.local` — data persists across popup close/reopen cycles and tab refreshes |
| **Encoding support** | DasÖrtliche scraping runs via the service worker fetch proxy (required for ISO-8859-1 encoding); external website crawling uses a separate UTF-8 fetch proxy |

</details>

---

## 🔐 Privacy Policy

AutoAzubi Extractor stores all data **locally on your device** using `chrome.storage.local`. No data is ever sent to external servers, and no analytics or tracking is used.

📄 [Read the full Privacy Policy](https://0xsnowz.github.io/AutoAzubi-extension/docs/privacy-policy.html)

---

<p align="center">
  Built with ❤️ for German apprenticeship recruiting &amp; local business lead outreach
</p>
