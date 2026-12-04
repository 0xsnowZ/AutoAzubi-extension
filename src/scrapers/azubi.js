import { BaseScraper } from "../core/base_scraper.js";
import { fetchWithRetry } from "../core/crawler.js";
import { parseHtml, resolveHref, sleep, waitForElement } from "../core/dom.js";
import { extractEmailFromHtml } from "../core/email.js";
import {
  extractAddressFromDoc,
  extractCompanyFromDoc,
  extractJobTitleFromDoc,
  extractPhoneFromHtml,
  resolveCompanyWebsite,
} from "../core/extractors.js";

export class AzubiScraper extends BaseScraper {
  constructor() {
    super({
      portalSource: "Azubi.de",
      sessionKey: "azubiScrapingSession",
    });

    this.baseUrl = "";
    this.page = 1;
    this.processedLinks = new Set();
    this.emptyPageCount = 0;
    this.dryPageCount = 0;
    this.MAX_EMPTY_PAGES = 10;
    this.MAX_DRY_PAGES = 20;
    this.BATCH_SIZE = 3;
  }

  extractJobLinksFromDoc(doc) {
    const links = new Set();
    if (!doc) return [];
    doc.querySelectorAll("a[href]").forEach((a) => {
      const href = a.getAttribute("href");
      if (!href) return;

      let url = resolveHref(href, "https://www.azubi.de");
      if (!url || !url.startsWith("http")) return;

      url = url.split("?")[0].split("#")[0];

      if (
        url.match(/azubi\.de\/(?:ausbildungsplatz|berufsausbildung|stelle)\/(?:\d+[\w\-]+|[\w\-]+\-\d+)\/?$/) ||
        url.match(/azubi\.de\/ausbildung\/stellenanzeige\/\d+[\w\-]*\/?$/)
      ) {
        links.add(url);
      }
    });
    return Array.from(links);
  }

  reset() {
    this.baseUrl = "";
    this.page = 1;
    this.processedLinks.clear();
    this.emptyPageCount = 0;
    this.dryPageCount = 0;
    return super.reset();
  }

  async onSessionRecovered(session) {
    this.baseUrl = session.baseUrl || "";
    this.page = session.page || 1;
    this.processedLinks = new Set(session.processedLinks || []);
    this.dryPageCount = session.dryPageCount || 0;
    this.emptyPageCount = session.emptyPageCount || 0;
    await super.onSessionRecovered(session);
  }

  async saveSession(extra = {}, includeData = true) {
    return super.saveSession(
      {
        baseUrl: this.baseUrl,
        page: this.page,
        processedLinks: Array.from(this.processedLinks),
        dryPageCount: this.dryPageCount,
        emptyPageCount: this.emptyPageCount,
        ...extra,
      },
      includeData
    );
  }

  async countResults() {
    await sleep(800);
    const selectors = [
      '[class*="result-count"]',
      '[class*="resultCount"]',
      '[class*="headline"]',
      "h1",
      "h2",
    ];

    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const text = el.innerText || el.textContent || "";
      const match = text.match(/([\d.,]+)\s*(Ausbildung|Stellen|Ergebnisse|results|freie|Jobs|Angebote)/i);
      if (match) return parseInt(match[1].replace(/[.,]/g, ""), 10);
      const numMatch = text.match(/^([\d.,]+)/);
      if (numMatch) return parseInt(numMatch[1].replace(/[.,]/g, ""), 10);
    }

    return this.extractJobLinksFromDoc(document).length;
  }

  async scrape() {
    if (!this.baseUrl) {
      const url = new URL(window.location.href);
      url.searchParams.delete("page");
      this.baseUrl = url.toString();
      this.page = parseInt(new URL(window.location.href).searchParams.get("page") || "1", 10);
    }

    if (this.page === 1 && this.extractJobLinksFromDoc(document).length === 0) {
      await waitForElement(
        'a[href*="/ausbildungsplatz/"], a[href*="/berufsausbildung/"], a[href*="/stelle/"], a[href*="/ausbildung/stellenanzeige/"]',
        3000
      );
    }

    await this.saveSession({}, false);

    let consecutiveFetchErrors = 0;
    while (this.canContinue()) {
      if (!(await this.waitIfPaused())) return;

      let pageDoc;
      if (this.page === 1 && this.extractJobLinksFromDoc(document).length > 0) {
        pageDoc = document;
      } else {
        const pageUrl = this.buildPageUrl(this.baseUrl, this.page);
        console.log(`[Azubi] Fetching page ${this.page}: ${pageUrl}`);
        try {
          const res = await fetchWithRetry(pageUrl, { credentials: "include" });
          if (!res || !res.ok) {
            console.warn("[Azubi] Page fetch failed:", res?.status);
            consecutiveFetchErrors++;
            if (consecutiveFetchErrors >= 2) break;
            this.page++;
            await this.saveSession({}, false);
            continue;
          }
          const html = await res.text();
          pageDoc = parseHtml(html);
          consecutiveFetchErrors = 0;
        } catch (err) {
          console.error("[Azubi] Error fetching page:", err);
          consecutiveFetchErrors++;
          if (consecutiveFetchErrors >= 2) break;
          this.page++;
          await this.saveSession({}, false);
          continue;
        }
      }

      const allPageLinks = this.extractJobLinksFromDoc(pageDoc);
      this.markCandidatesSeen(allPageLinks.length, pageDoc);
      const jobLinks = allPageLinks.filter((l) => !this.processedLinks.has(l));
      console.log(`[Azubi] Page ${this.page}: found ${jobLinks.length} new job links`);

      if (jobLinks.length === 0) {
        this.emptyPageCount++;
        if (this.emptyPageCount >= this.MAX_EMPTY_PAGES) {
          console.log(`[Azubi] No more results after ${this.MAX_EMPTY_PAGES} empty pages.`);
          break;
        }
        this.page++;
        await this.saveSession({}, false);
        continue;
      }

      this.emptyPageCount = 0;
      const countBefore = this.scrapedData.length;

      const batchResult = await this.processBatch(jobLinks, {
        batchSize: this.BATCH_SIZE,
        isSeen: (jobUrl) => this.processedLinks.has(jobUrl),
        markSeen: (jobUrl) => this.processedLinks.add(jobUrl),
        jitterRangeMs: [150, 350],
        worker: async (jobUrl) => {
          this.sendProgress(`Job ${this.processedHits} · Page ${this.page}`);
          try {
            const response = await fetchWithRetry(jobUrl, { credentials: "include" });
            if (!response.ok) {
              console.warn("[Azubi] Fetch failed:", jobUrl, response.status);
              return;
            }

            const html = await response.text();
            const doc = parseHtml(html);

            let email = extractEmailFromHtml(html, "azubi.de");
            const website = await resolveCompanyWebsite(doc, "azubi.de");

            if (!email && website && this.canContinue()) {
              email = await this.fallbackDeepEmailLookup(website, "Azubi");
            }

            if (!email || !this.canContinue()) {
              if (!email) console.log("[Azubi] No email found, skipping:", jobUrl);
              return;
            }

            const phone = extractPhoneFromHtml(html);
            let company = extractCompanyFromDoc(doc);
            const address = extractAddressFromDoc(doc);
            const jobTitle = extractJobTitleFromDoc(doc, company);

            if (!company) {
              const titleEl = doc.querySelector("title") || doc.querySelector("h1");
              if (titleEl) {
                let title = titleEl.textContent.trim();
                title = title.replace(/\s*[|–—-]\s*(azubi\.de|azubi).*$/i, "").trim();
                const beiMatch = title.match(/\s+bei\s+(.+)$/i);
                const candidate = beiMatch ? beiMatch[1].trim() : title;
                if (candidate && candidate.length < 120 && candidate.toLowerCase() !== (jobTitle || "").toLowerCase()) {
                  company = candidate;
                }
              }
            }

            const added = this.addLead(
              {
                company: company || "Unknown",
                jobTitle,
                email,
                address,
                contact: "",
                link: jobUrl,
                website: website || "",
                phone,
              },
              true
            );

            if (added) {
              console.log(`[Azubi] Extracted (${this.portalCount}/${this.targetLimit}):`, {
                company,
                email,
                address,
                phone,
              });
            }
          } catch (err) {
            console.error("[Azubi] Error fetching:", jobUrl, err);
          }
        },
      });
      if (batchResult.pausedOut) return;

      if (this.scrapedData.length === countBefore) {
        this.dryPageCount++;
        if (this.dryPageCount >= this.MAX_DRY_PAGES) {
          console.log(`[Azubi] Stopping after ${this.MAX_DRY_PAGES} consecutive dry pages.`);
          break;
        }
      } else {
        this.dryPageCount = 0;
      }

      if (this.canContinue()) {
        this.page++;
        await this.saveSession({}, false);
      }
    }

    await this.finish({
      early: this.dryPageCount >= this.MAX_DRY_PAGES,
      empty: this.emptyPageCount >= this.MAX_EMPTY_PAGES,
      totalChecked: this.processedHits || this.processedLinks.size || this.portalCount,
    });
  }
}

if (typeof window !== "undefined" && typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id) {
  if (!window._azubiScraperInstance) {
    window._azubiScraperInstance = new AzubiScraper();
    window._azubiScraperInstance.init();
  }
}

