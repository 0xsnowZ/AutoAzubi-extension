var AzubiScraper = (typeof window !== "undefined" && window.AzubiScraper) || class AzubiScraper extends (typeof BaseScraper !== "undefined" ? BaseScraper : (typeof window !== "undefined" && window.BaseScraper)) {
  constructor() {
    super({
      portalSource: "Azubi.de",
      sessionKey: "azubiScrapingSession",
    });

    this.baseUrl = "";
    this.page = 1;
    this.processedLinks = new Set();
    this.emptyPageCount = 0;
    this.MAX_EMPTY_PAGES = 10;
  }

  /**
   * Extract unique job detail links matching azubi.de patterns.
   */
  extractJobLinksFromDoc(doc) {
    const links = new Set();
    if (!doc) return [];
    doc.querySelectorAll("a[href]").forEach((a) => {
      const href = a.getAttribute("href");
      if (!href) return;

      let url = resolveHref(href, "https://www.azubi.de");
      if (!url || !url.startsWith("http")) return;

      url = url.split("?")[0]; // strip query params

      if (
        url.match(/azubi\.de\/ausbildungsplatz\/\d+[\w\-]+$/) ||
        url.match(/azubi\.de\/berufsausbildung\/\d+[\w\-]+$/) ||
        url.match(/azubi\.de\/stelle\/\d+[\w\-]+$/)
      ) {
        links.add(url);
      }
    });
    return Array.from(links);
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
      ...extra,
    });
  }

  /**
   * Count available search results on current page.
   */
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
      const match = text.match(
        /([\d.,]+)\s*(Ausbildung|Stellen|Ergebnisse|results|freie|Jobs|Angebote)/i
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
    if (!this.baseUrl) {
      const url = new URL(window.location.href);
      url.searchParams.delete("page");
      this.baseUrl = url.toString();
      this.page = parseInt(
        new URL(window.location.href).searchParams.get("page") || "1",
        10
      );
    }

    await sleep(500);
    await this.saveSession();

    while (this.canContinue()) {
      if (!(await this.waitIfPaused())) return;

      let pageDoc;
      if (this.page === 1) {
        pageDoc = document;
      } else {
        const pageUrl = this.buildPageUrl(this.baseUrl, this.page);
        console.log(`[Azubi] Fetching page ${this.page}: ${pageUrl}`);
        try {
          const res = await fetchWithRetry(pageUrl, { credentials: "include" });
          if (!res.ok) {
            console.warn("[Azubi] Page fetch failed:", res.status);
            break;
          }
          const html = await res.text();
          pageDoc = parseHtml(html);
        } catch (err) {
          console.error("[Azubi] Error fetching page:", err);
          break;
        }
      }

      const jobLinks = this.extractJobLinksFromDoc(pageDoc).filter(
        (l) => !this.processedLinks.has(l)
      );
      console.log(
        `[Azubi] Page ${this.page}: found ${jobLinks.length} new job links`
      );

      if (jobLinks.length === 0) {
        this.emptyPageCount++;
        if (this.emptyPageCount >= this.MAX_EMPTY_PAGES) {
          console.log(
            `[Azubi] No more results after ${this.MAX_EMPTY_PAGES} empty pages.`
          );
          break;
        }
        this.page++;
        await this.saveSession();
        continue;
      }

      this.emptyPageCount = 0;

      for (const jobUrl of jobLinks) {
        if (!this.canContinue()) break;
        if (!(await this.waitIfPaused())) return;

        this.processedLinks.add(jobUrl);
        this.processedHits++;

        try {
          const response = await fetchWithRetry(jobUrl, {
            credentials: "include",
          });
          if (!response.ok) {
            console.warn("[Azubi] Fetch failed:", jobUrl, response.status);
            continue;
          }

          const html = await response.text();
          const doc = parseHtml(html);

          let email = extractEmailFromHtml(html);
          const website = await resolveCompanyWebsite(doc, "azubi.de");

          // Deep Email Lookup fallback
          if (!email && website) {
            email = await this.fallbackDeepEmailLookup(website, "Azubi");
          }

          if (!email) {
            console.log("[Azubi] No email found, skipping:", jobUrl);
            continue;
          }

          const phone = extractPhoneFromHtml(html);
          let company = extractCompanyFromDoc(doc);

          // Azubi.de fallback: try specific selectors
          if (!company) {
            const azubiSelectors = [
              "h2.company-header",
              ".company-header a",
              ".company-header",
              "[data-company]",
              ".listing-company",
              ".job-company",
              ".company a",
              ".company",
            ];
            for (const sel of azubiSelectors) {
              const el = doc.querySelector(sel);
              if (el) {
                const text = el.textContent.trim();
                if (text && text.length < 120) {
                  company = text;
                  break;
                }
              }
            }
          }

          // Final fallback: use job title
          if (!company) {
            const titleEl = doc.querySelector("h1") || doc.querySelector("title");
            if (titleEl) {
              let title = titleEl.textContent.trim();
              title = title
                .replace(/\s*[|–—-]\s*(azubi\.de|azubi).*$/i, "")
                .trim();
              if (title && title.length < 120) company = title;
            }
          }

          const address = extractAddressFromDoc(doc);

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
              `[Azubi] Extracted (${this.portalCount}/${this.targetLimit}):`,
              { company, email, address, phone }
            );
            await this.saveSession();
          }
        } catch (err) {
          console.error("[Azubi] Error fetching:", jobUrl, err);
        }

        await sleep(300); // Anti-bot jitter

        if (this.processedLinks.size % 5 === 0) {
          await this.saveSession();
        }
      }

      if (this.canContinue()) {
        this.page++;
        await this.saveSession();
      }
    }

    this.finish();
  }
}

if (typeof window !== "undefined") {
  window.AzubiScraper = AzubiScraper;
}

// ─── Initialize Scraper ──────────────────────────────────────────────────────────
if (typeof window !== "undefined" && typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id) {
  if (!window._azubiScraperInstance) {
    window._azubiScraperInstance = new AzubiScraper();
    window._azubiScraperInstance.init();
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { AzubiScraper };
}
