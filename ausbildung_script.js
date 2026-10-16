// ausbildung_script.js - Scraper for ausbildung.de using Unified BaseScraper
// PAGINATION STRATEGY: Direct in-memory URL pagination with fetchWithRetry.
// Server-rendered search pages return all job links reliably via SSR HTML.
// We fetch pages in the background without disruptive window.location.href reloads,
// eliminating Next.js hydration race conditions, tab flickering, and session loss.
// Fallback: If fetch has no links, checks live DOM and 'Mehr Ergebnisse laden' button.

var AusbildungScraper = (typeof window !== "undefined" && window.AusbildungScraper) || class AusbildungScraper extends (typeof BaseScraper !== "undefined" ? BaseScraper : (typeof window !== "undefined" && window.BaseScraper)) {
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
  }

  /**
   * Extract job listing links from an HTML document.
   */
  extractJobLinksFromDoc(doc) {
    const links = new Set();
    if (!doc) return [];
    doc.querySelectorAll('a[href*="/stellen/"]').forEach((a) => {
      const href = a.getAttribute("href");
      if (!href) return;
      let url = href.startsWith("http")
        ? href
        : "https://www.ausbildung.de" + href;
      url = url.split("?")[0]; // strip tracking query params
      // Ensure it's a specific job listing, not the directory root
      if (url.includes("/stellen/") && !url.endsWith("/stellen/")) {
        links.add(url);
      }
    });
    return Array.from(links);
  }

  /**
   * Helper to find 'Mehr Ergebnisse laden' button on the live page.
   */
  findLoadMoreButton() {
    const explicit = document.querySelector(
      'button[data-testid*="load-more"], button[data-testid*="pagination-more"], button[class*="loadMore"], button[class*="LoadMore"]'
    );
    if (explicit && !explicit.disabled && explicit.offsetParent !== null) {
      return explicit;
    }

    const buttons = Array.from(
      document.querySelectorAll('button, a[role="button"], div[role="button"]')
    );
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

  /**
   * Build URL for a specific pagination page.
   */
  buildPageUrl(baseUrl, page) {
    const url = new URL(baseUrl);
    if (page > 1) {
      url.searchParams.set("page", page);
    } else {
      url.searchParams.delete("page");
    }
    return url.toString();
  }

  /**
   * Restore portal-specific session state on tab reload/resume.
   */
  async onSessionRecovered(session) {
    this.baseUrl = session.baseUrl || "";
    this.page = session.page || 1;
    this.processedLinks = new Set(session.processedLinks || []);
    this.dryPageCount = session.dryPageCount || 0;
    this.emptyPageCount = session.emptyPageCount || 0;
    await super.onSessionRecovered(session);
  }

  /**
   * Save session snapshot including pagination progress.
   */
  async saveSession(extra = {}) {
    return super.saveSession({
      baseUrl: this.baseUrl,
      page: this.page,
      processedLinks: Array.from(this.processedLinks),
      dryPageCount: this.dryPageCount,
      emptyPageCount: this.emptyPageCount,
      ...extra,
    });
  }

  /**
   * Count total available positions on page.
   */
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
      const match = text.match(
        /([\d.,]+)\s*(freie|Ausbildung|Stellen|Ergebnisse|results)/i
      );
      if (match) return parseInt(match[1].replace(/[.,]/g, ""), 10);
      const numMatch = text.match(/^([\d.,]+)/);
      if (numMatch) return parseInt(numMatch[1].replace(/[.,]/g, ""), 10);
    }
    return this.extractJobLinksFromDoc(document).length;
  }

  /**
   * Core scraping loop implementation.
   */
  async scrape() {
    // Determine base search URL
    if (!this.baseUrl) {
      const url = new URL(window.location.href);
      url.searchParams.delete("page");
      this.baseUrl = url.toString();
      this.page = parseInt(
        new URL(window.location.href).searchParams.get("page") || "1",
        10
      );
    }

    // Wait briefly for live DOM to settle if starting on page 1 with 0 links
    if (this.page === 1 && this.extractJobLinksFromDoc(document).length === 0) {
      await waitForElement('a[href*="/stellen/"]', 3000);
    }

    await this.saveSession();

    while (this.canContinue()) {
      if (!(await this.waitIfPaused())) return;

      let pageDoc = null;
      let jobLinks = [];

      // If on page 1 and live DOM already has job links, use live DOM
      if (this.page === 1 && this.extractJobLinksFromDoc(document).length > 0) {
        pageDoc = document;
        jobLinks = this.extractJobLinksFromDoc(pageDoc).filter(
          (l) => !this.processedLinks.has(l)
        );
      }

      // If not page 1 or live DOM had no unvisited links, fetch via URL
      if (jobLinks.length === 0) {
        const pageUrl = this.buildPageUrl(this.baseUrl, this.page);
        console.log(`[Ausbildung] Fetching page ${this.page}: ${pageUrl}`);
        this.sendProgress(`Loading page ${this.page}...`);

        try {
          const res = await fetchWithRetry(pageUrl, {
            credentials: "include",
            headers: {
              Accept:
                "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            },
          });
          if (res.ok) {
            const html = await res.text();
            pageDoc = parseHtml(html);
            jobLinks = this.extractJobLinksFromDoc(pageDoc).filter(
              (l) => !this.processedLinks.has(l)
            );
          } else {
            console.warn(
              `[Ausbildung] Page fetch failed with status ${res.status}: ${pageUrl}`
            );
          }
        } catch (err) {
          console.error(`[Ausbildung] Error fetching page ${pageUrl}:`, err);
        }
      }

      // Fallback: If still no links, try checking live DOM or clicking 'Mehr Ergebnisse laden'
      if (jobLinks.length === 0) {
        const liveNewLinks = this.extractJobLinksFromDoc(document).filter(
          (l) => !this.processedLinks.has(l)
        );
        if (liveNewLinks.length > 0) {
          jobLinks = liveNewLinks;
        } else {
          const loadMoreBtn = this.findLoadMoreButton();
          if (loadMoreBtn) {
            console.log(
              "[Ausbildung] Attempting to click 'Mehr Ergebnisse laden' button on live page..."
            );
            loadMoreBtn.scrollIntoView({ behavior: "smooth", block: "center" });
            await sleep(300);
            loadMoreBtn.click();
            await sleep(2000);
            jobLinks = this.extractJobLinksFromDoc(document).filter(
              (l) => !this.processedLinks.has(l)
            );
          }
        }
      }

      console.log(
        `[Ausbildung] Page ${this.page}: ${jobLinks.length} new links found`
      );

      if (jobLinks.length === 0) {
        this.emptyPageCount++;
        console.log(
          `[Ausbildung] Empty page ${this.emptyPageCount}/${this.MAX_EMPTY_PAGES} on page ${this.page}`
        );
        if (this.emptyPageCount >= this.MAX_EMPTY_PAGES) {
          console.log("[Ausbildung] No more results found. Scraping complete.");
          break;
        }
        this.page++;
        await this.saveSession();
        continue;
      }

      this.emptyPageCount = 0;
      const countBefore = this.scrapedData.length;

      for (const jobUrl of jobLinks) {
        if (!this.canContinue()) break;
        if (!(await this.waitIfPaused())) return;

        this.processedLinks.add(jobUrl);
        this.processedHits++;

        this.sendProgress(`Job ${this.processedHits} · Page ${this.page}`);

        try {
          const response = await fetchWithRetry(jobUrl, {
            credentials: "include",
            headers: { Accept: "text/html,application/xhtml+xml" },
          });
          if (!response.ok) {
            console.warn(
              `[Ausbildung] Fetch failed (${response.status}): ${jobUrl}`
            );
            continue;
          }

          const html = await response.text();
          const doc = parseHtml(html);

          let email = extractEmailFromHtml(html);
          const website = await resolveCompanyWebsite(doc, "ausbildung.de");

          // Deep Email Lookup fallback if no direct email is in the job card
          if (!email && website) {
            email = await this.fallbackDeepEmailLookup(website, "Ausbildung");
          }

          if (!email) continue;

          let company = extractCompanyFromDoc(doc);
          // Fallback: use job title as company name when company can't be found
          if (!company) {
            const titleEl = doc.querySelector("h1") || doc.querySelector("title");
            if (titleEl) {
              let title = titleEl.textContent.trim();
              title = title
                .replace(/\s*[|–—-]\s*(ausbildung\.de|ausbildung).*$/i, "")
                .trim();
              if (title && title.length < 120) company = title;
            }
          }

          const address = extractAddressFromDoc(doc);
          const phone = extractPhoneFromHtml(html);

          const added = this.addLead(
            {
              company: company || "Unknown",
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
            console.log(
              `[Ausbildung] ✓ (${this.portalCount}/${this.targetLimit}): ${company} <${email}>`
            );
            await this.saveSession();
          }
        } catch (err) {
          console.error(`[Ausbildung] Error processing ${jobUrl}:`, err);
        }

        // Anti-bot jitter
        await sleep(Math.floor(Math.random() * 250) + 200);
      }

      if (!this.canContinue()) break;

      // Check if this page was dry (no new emails found)
      if (this.scrapedData.length === countBefore) {
        this.dryPageCount++;
        console.log(
          `[Ausbildung] Dry page ${this.dryPageCount}/${this.MAX_DRY_PAGES} (page ${this.page} had no emails)`
        );
        if (this.dryPageCount >= this.MAX_DRY_PAGES) {
          console.log(
            `[Ausbildung] Too many dry pages. Finishing with ${this.scrapedData.length} results.`
          );
          this.sendProgress("Done — no more emails found");
          break;
        }
      } else {
        this.dryPageCount = 0;
      }

      this.page++;
      await this.saveSession();
    }

    this.finish({
      early: this.dryPageCount >= this.MAX_DRY_PAGES,
      empty: this.emptyPageCount >= this.MAX_EMPTY_PAGES,
    });
  }
}

if (typeof window !== "undefined") {
  window.AusbildungScraper = AusbildungScraper;
}

// ─── Initialize Scraper ──────────────────────────────────────────────────────────
if (typeof window !== "undefined" && typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id) {
  if (!window._ausbildungScraperInstance) {
    window._ausbildungScraperInstance = new AusbildungScraper();
    window._ausbildungScraperInstance.init();
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { AusbildungScraper };
}
