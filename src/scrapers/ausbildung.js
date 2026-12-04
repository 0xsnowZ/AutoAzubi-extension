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

export class AusbildungScraper extends BaseScraper {
  constructor() {
    super({
      portalSource: "Ausbildung.de",
      sessionKey: "ausbildungScrapingSession",
    });

    this.baseUrl = "";
    this.page = 1;
    this.processedLinks = new Set();
    this.emptyPageCount = 0;
    this.dryPageCount = 0;
    this.MAX_EMPTY_PAGES = 15;
    this.MAX_DRY_PAGES = 20;
    this.BATCH_SIZE = 3;
  }

  extractJobLinksFromDoc(doc) {
    const links = new Set();
    if (!doc) return [];
    doc.querySelectorAll('a[href*="/stellen/"]').forEach((a) => {
      const href = a.getAttribute("href");
      if (!href) return;
      let url = resolveHref(href, "https://www.ausbildung.de");
      url = url.split("?")[0];
      if (url.includes("/stellen/") && !url.endsWith("/stellen/")) {
        links.add(url);
      }
    });
    return Array.from(links);
  }

  findLoadMoreButton() {
    const explicit = document.querySelector(
      'button[data-testid*="load-more"], button[data-testid*="pagination-more"], button[class*="loadMore"], button[class*="LoadMore"]'
    );
    if (explicit && !explicit.disabled && explicit.offsetParent !== null) {
      return explicit;
    }

    const buttons = Array.from(document.querySelectorAll('button, a[role="button"], div[role="button"]'));
    for (const btn of buttons) {
      if (btn.disabled || btn.offsetParent === null) continue;
      const txt = (btn.textContent || "").trim().toLowerCase();
      if (
        txt.includes("mehr ergebnisse laden") ||
        txt.includes("weitere ergebnisse") ||
        txt.includes("mehr laden") ||
        txt.includes("weitere anzeigen") ||
        txt.includes("weitere laden")
      ) {
        return btn;
      }
    }
    return null;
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
    const headlineSelectors = [
      '[class*="headline"]',
      '[class*="result-count"]',
      '[class*="SearchResults"] h1',
      '[class*="SearchResults"] h2',
      '[data-testid="search-result-title"]',
      "h1",
      "h2",
    ];
    for (const sel of headlineSelectors) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const text = el.innerText || el.textContent || "";
      const match = text.match(/([\d.,]+)\s*(freie|Ausbildung|Stellen|Ergebnisse|results)/i);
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
      await waitForElement('a[href*="/stellen/"]', 3000);
    }

    await this.saveSession({}, false);

    while (this.canContinue()) {
      if (!(await this.waitIfPaused())) return;

      let pageDoc = null;
      let jobLinks = [];

      if (this.page === 1 && this.extractJobLinksFromDoc(document).length > 0) {
        pageDoc = document;
        jobLinks = this.extractJobLinksFromDoc(pageDoc).filter((l) => !this.processedLinks.has(l));
      }

      if (jobLinks.length === 0) {
        const pageUrl = this.buildPageUrl(this.baseUrl, this.page);
        console.log(`[Ausbildung] Fetching page ${this.page}: ${pageUrl}`);
        this.sendProgress(`Loading page ${this.page}...`);

        try {
          const res = await fetchWithRetry(pageUrl, {
            credentials: "include",
            headers: {
              Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            },
          });
          if (res.ok) {
            const html = await res.text();
            pageDoc = parseHtml(html);
            jobLinks = this.extractJobLinksFromDoc(pageDoc).filter((l) => !this.processedLinks.has(l));
          } else {
            console.warn(`[Ausbildung] Page fetch failed with status ${res.status}: ${pageUrl}`);
          }
        } catch (err) {
          console.error(`[Ausbildung] Error fetching page ${pageUrl}:`, err);
        }
      }

      if (jobLinks.length === 0) {
        const liveNewLinks = this.extractJobLinksFromDoc(document).filter((l) => !this.processedLinks.has(l));
        if (liveNewLinks.length > 0) {
          jobLinks = liveNewLinks;
        } else {
          const loadMoreBtn = this.findLoadMoreButton();
          if (loadMoreBtn && !loadMoreBtn.disabled) {
            console.log("[Ausbildung] Attempting to click 'Mehr Ergebnisse laden' button on live page...");
            loadMoreBtn.scrollIntoView({ behavior: "smooth", block: "center" });
            await sleep(300);
            loadMoreBtn.click();
            await waitForElement(
              () => {
                const nextLinks = this.extractJobLinksFromDoc(document).filter(
                  (l) => !this.processedLinks.has(l)
                );
                return nextLinks.length > 0 ? document.body || document.documentElement : null;
              },
              3500
            );
            jobLinks = this.extractJobLinksFromDoc(document).filter((l) => !this.processedLinks.has(l));
          }
        }
      }

      this.markCandidatesSeen(jobLinks.length, pageDoc || (typeof document !== "undefined" ? document : null));
      console.log(`[Ausbildung] Page ${this.page}: ${jobLinks.length} new links found`);

      if (jobLinks.length === 0) {
        this.emptyPageCount++;
        console.log(`[Ausbildung] Empty page ${this.emptyPageCount}/${this.MAX_EMPTY_PAGES} on page ${this.page}`);
        if (this.emptyPageCount >= this.MAX_EMPTY_PAGES) {
          console.log("[Ausbildung] No more results found. Scraping complete.");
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
            const response = await fetchWithRetry(jobUrl, {
              credentials: "include",
              headers: { Accept: "text/html,application/xhtml+xml" },
            });
            if (!response.ok) {
              console.warn(`[Ausbildung] Fetch failed (${response.status}): ${jobUrl}`);
              return;
            }

            const html = await response.text();
            const doc = parseHtml(html);

            let email = extractEmailFromHtml(html, "ausbildung.de");
            const website = await resolveCompanyWebsite(doc, "ausbildung.de");

            if (!email && website && this.canContinue()) {
              email = await this.fallbackDeepEmailLookup(website, "Ausbildung");
            }

            if (!email || !this.canContinue()) return;

            let company = extractCompanyFromDoc(doc);
            if (!company) {
              const titleEl = doc.querySelector("h1") || doc.querySelector("title");
              if (titleEl) {
                let title = titleEl.textContent.trim();
                title = title.replace(/\s*[|–—-]\s*(ausbildung\.de|ausbildung).*$/i, "").trim();
                if (title && title.length < 120) company = title;
              }
            }

            const address = extractAddressFromDoc(doc);
            const phone = extractPhoneFromHtml(html);
            const jobTitle = extractJobTitleFromDoc(doc, company);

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
              console.log(`[Ausbildung] ✓ (${this.portalCount}/${this.targetLimit}): ${company} <${email}>`);
            }
          } catch (err) {
            console.error(`[Ausbildung] Error processing ${jobUrl}:`, err);
          }
        },
      });
      if (batchResult.pausedOut) return;

      if (!this.canContinue()) break;

      if (this.scrapedData.length === countBefore) {
        this.dryPageCount++;
        console.log(`[Ausbildung] Dry page ${this.dryPageCount}/${this.MAX_DRY_PAGES} (page ${this.page} had no emails)`);
        if (this.dryPageCount >= this.MAX_DRY_PAGES) {
          console.log(`[Ausbildung] Too many dry pages. Finishing with ${this.scrapedData.length} results.`);
          this.sendProgress("Done — no more emails found");
          break;
        }
      } else {
        this.dryPageCount = 0;
      }

      this.page++;
      await this.saveSession({}, false);
    }

    await this.finish({
      early: this.dryPageCount >= this.MAX_DRY_PAGES,
      empty: this.emptyPageCount >= this.MAX_EMPTY_PAGES,
    });
  }
}

if (typeof window !== "undefined" && typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id) {
  if (!window._ausbildungScraperInstance) {
    window._ausbildungScraperInstance = new AusbildungScraper();
    window._ausbildungScraperInstance.init();
  }
}

