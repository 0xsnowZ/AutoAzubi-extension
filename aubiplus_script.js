var AubiPlusScraper = (typeof window !== "undefined" && window.AubiPlusScraper) || class AubiPlusScraper extends (typeof BaseScraper !== "undefined" ? BaseScraper : (typeof window !== "undefined" && window.BaseScraper)) {
  constructor() {
    super({
      portalSource: "Aubi-Plus.de",
      sessionKey: "aubiplusScrapingSession",
    });

    this.seenUrls = new Set();
    this.currentPage = 1;
    this.currentPageUrl = "";
    this.emptyPageCount = 0;
    this.MAX_EMPTY_PAGES = 10;
    this.BATCH_SIZE = 5;
  }

  /**
   * Reset scraper state and saved session.
   */
  async reset() {
    this.currentPage = 1;
    this.currentPageUrl = "";
    this.seenUrls.clear();
    this.emptyPageCount = 0;
    await super.reset();
  }

  /**
   * Apply portal filters on the live page (e.g. only vocational training).
   */
  async applyFilters() {
    const dropdownBtn = await waitForElement(".btn-filter", 5000);
    if (dropdownBtn) {
      dropdownBtn.click();
      const ausbildungCheckbox = await waitForElement(
        "#fTyp_ausbildung",
        3000
      );
      const ausbildungLabel = document.querySelector(
        'label[for="fTyp_ausbildung"]'
      );
      if (ausbildungCheckbox && ausbildungLabel) {
        if (!ausbildungCheckbox.checked) {
          ausbildungLabel.click();
          await sleep(800);
        }
      }
    }
  }

  /**
   * Restore portal-specific session state on tab reload/resume.
   */
  async onSessionRecovered(session) {
    this.currentPage = session.currentPage || 1;
    this.currentPageUrl = session.currentPageUrl || "";
    this.seenUrls = new Set(session.seenUrls || []);
    await super.onSessionRecovered(session);
  }

  /**
   * Save session snapshot.
   */
  async saveSession(extra = {}) {
    return super.saveSession({
      currentPage: this.currentPage,
      currentPageUrl: this.currentPageUrl || (typeof window !== "undefined" ? window.location.href : ""),
      seenUrls: Array.from(this.seenUrls),
      ...extra,
    });
  }

  /**
   * Count available search results on current page.
   */
  async countResults() {
    await this.applyFilters();
    const titleEl =
      (await waitForElement(
        ".mb-0.pe-5.pe-sm-0.text-md-center.suchmaschine-title",
        5000
      )) || (await waitForElement(".suchmaschine-title", 2000));
    if (titleEl) {
      const dangerSpan = titleEl.querySelector(".text-danger");
      if (dangerSpan) {
        const numText = dangerSpan.innerText.replace(/\D/g, "");
        const num = parseInt(numText, 10);
        return isNaN(num) ? 0 : num;
      }
    }
    return 0;
  }

  /**
   * Core scraping loop implementation with batch fetching.
   */
  async scrape() {
    await this.applyFilters();
    await sleep(1000);

    // Populate seenUrls from existing leads to prevent duplicate fetches across sessions
    for (const item of this.scrapedData) {
      if (item.link) this.seenUrls.add(item.link);
    }

    let docToSearch = document;

    // If resuming from a later page, fetch that page's HTML to start docToSearch at the correct page
    if (this.currentPage > 1 && this.currentPageUrl && typeof fetchWithRetry === "function") {
      try {
        console.log(`[AubiPlus] Resuming at page ${this.currentPage}: ${this.currentPageUrl}`);
        const res = await fetchWithRetry(this.currentPageUrl);
        const text = await res.text();
        docToSearch = parseHtml(text);
      } catch (e) {
        console.error("[AubiPlus] Error resuming at pageUrl, falling back to document:", e);
      }
    }

    while (this.canContinue()) {
      if (!(await this.waitIfPaused())) return;

      if (this.currentPage > 1) {
        let nextBtn =
          docToSearch.querySelector(
            'li.page-item:not(.disabled) a[rel="next"]'
          ) ||
          docToSearch.querySelector(
            'li.page-item:not(.disabled) a.page-link[aria-label*="Next"]'
          ) ||
          docToSearch.querySelector(
            'li.page-item:not(.disabled) a.page-link[aria-label*="Weiter"]'
          ) ||
          Array.from(
            docToSearch.querySelectorAll(
              "ul.pagination li.page-item:not(.disabled) a.page-link"
            )
          ).find(
            (a) =>
              (a.textContent || "").includes("»") ||
              (a.textContent || "").includes("Weiter") ||
              (a.textContent || "").includes("Nächste")
          );

        const rawHref = nextBtn
          ? (nextBtn.getAttribute("href") || "").trim()
          : "";
        if (
          !nextBtn ||
          !rawHref ||
          rawHref === "#" ||
          rawHref.startsWith("javascript:")
        ) {
          console.log(
            "[AubiPlus] No next page button found or reached last page. Pagination ends."
          );
          break;
        }

        try {
          const nextUrl = resolveHref(rawHref, "https://www.aubi-plus.de");
          console.log("[AubiPlus] Fetching next page: ", nextUrl);
          const res = await fetchWithRetry(nextUrl);
          const text = await res.text();
          docToSearch = parseHtml(text);
          this.currentPageUrl = nextUrl;
        } catch (e) {
          console.error("[AubiPlus] Error fetching next page", e);
          break;
        }
      }

      const cards = docToSearch.querySelectorAll(
        ".my-3.text-primary-dark.overflow-hidden.rounded-3"
      );
      if (cards.length === 0) {
        console.log("[AubiPlus] No cards found on this page.");
        break;
      }

      // Collect card URLs
      const cardUrls = [];
      for (let i = 0; i < cards.length; i++) {
        let linkElement =
          cards[i].querySelector("a.stretched-link") ||
          cards[i].querySelector("h2 a") ||
          cards[i].querySelector('a:not([href="#"])');
        if (cards[i].tagName === "A") linkElement = cards[i];
        if (!linkElement) continue;

        let href = linkElement.href || linkElement.getAttribute("href");
        if (!href) continue;

        href = resolveHref(
          linkElement.getAttribute("href") || href,
          "https://www.aubi-plus.de"
        );

        if (!this.seenUrls.has(href)) {
          this.seenUrls.add(href);
          cardUrls.push(href);
        }
      }

      if (cardUrls.length === 0) {
        this.emptyPageCount++;
        if (this.emptyPageCount >= this.MAX_EMPTY_PAGES) {
          console.log(
            `[AubiPlus] No new cards after ${this.MAX_EMPTY_PAGES} pages. Ending.`
          );
          break;
        }
        this.currentPage++;
        await this.saveSession();
        continue;
      }

      this.emptyPageCount = 0;

      // Process in parallel batches
      for (let i = 0; i < cardUrls.length; i += this.BATCH_SIZE) {
        if (!this.canContinue()) break;
        if (!(await this.waitIfPaused())) return;

        const batch = cardUrls.slice(i, i + this.BATCH_SIZE);
        const results = await Promise.allSettled(
          batch.map(async (href) => {
            try {
              const response = await fetchWithRetry(href);
              const text = await response.text();
              const doc = parseHtml(text);

              // JSON-LD or DOM extraction
              const companyName =
                (() => {
                  const orgMatch = text.match(
                    /"hiringOrganization"\s*:\s*\{[^}]*"name"\s*:\s*"([^"]+)"/
                  );
                  if (orgMatch) {
                    return orgMatch[1].replace(
                      /\\u[\da-fA-F]{4}/g,
                      (m) => String.fromCharCode(parseInt(m.slice(2), 16))
                    );
                  }
                  return extractCompanyFromDoc(doc);
                })() ||
                (() => {
                  const el = doc.querySelector(".fs-6.mb-0.lh-1");
                  return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
                })();

              const address =
                (() => {
                  const street =
                    (text.match(/"streetAddress"\s*:\s*"([^"]+)"/) || [])[1] || "";
                  const postal =
                    (text.match(/"postalCode"\s*:\s*"([^"]+)"/) || [])[1] || "";
                  const locality =
                    (text.match(/"addressLocality"\s*:\s*"([^"]+)"/) || [])[1] || "";
                  if (street || postal || locality) {
                    return [street, postal, locality]
                      .filter(Boolean)
                      .join(", ")
                      .replace(/\\u[\da-fA-F]{4}/g, (m) =>
                        String.fromCharCode(parseInt(m.slice(2), 16))
                      );
                  }
                  return extractAddressFromDoc(doc);
                })() ||
                (() => {
                  const icons = doc.querySelectorAll(".fa-location-dot");
                  for (let icon of icons) {
                    if (
                      icon.nextElementSibling &&
                      icon.nextElementSibling.tagName === "SPAN"
                    ) {
                      return icon.nextElementSibling.textContent.trim();
                    }
                  }
                  return "";
                })();

              let email = extractEmailFromHtml(text);
              const website = await resolveCompanyWebsite(doc, "aubi-plus.de");
              const phone =
                (() => {
                  const el = doc.querySelector(".phoneNumber");
                  return el ? el.textContent.trim() : "";
                })() || extractPhoneFromHtml(text);

              const contact = (() => {
                const contactMatch = text.match(
                  /<strong>\s*((?:Frau|Herr)\s+[^<]+?)\s*<\/strong>/i
                );
                if (contactMatch) return contactMatch[1].trim();
                const altMatch = text.match(
                  /ansprechpartner[^>]*alt="([^"]+)"/i
                );
                if (altMatch) return altMatch[1].trim();
                return "";
              })();

              return {
                href,
                companyName,
                address,
                email,
                phone,
                contact,
                website,
              };
            } catch (err) {
              console.error("[AubiPlus] Error fetching details:", err);
              return null;
            }
          })
        );

        // Process batch results
        for (const result of results) {
          if (result.status !== "fulfilled" || !result.value) continue;
          if (!this.canContinue()) break;

          const { href, companyName, address, phone, contact, website } =
            result.value;
          let email = result.value.email;

          // Deep Email Lookup fallback
          if (!email && website) {
            email = await this.fallbackDeepEmailLookup(website, "AubiPlus");
          }

          if (!email) {
            this.sendProgress(
              `Checking: ${companyName || "Unknown"} (no email)`
            );
            continue;
          }

          // Add lead without intermediate storage save (saved once per batch)
          this.addLead(
            {
              company: companyName,
              email: email,
              address: address,
              contact: contact || "",
              link: href,
              website: website || "",
              phone: phone,
            },
            true
          );
        }

        // Save once per batch
        await this.saveSession();

        // Anti-bot delay between batches
        await sleep(200);
      }

      this.currentPage++;
      await this.saveSession();
    }

    this.finish({ totalChecked: this.seenUrls.size || this.portalCount });
  }
}

if (typeof window !== "undefined") {
  window.AubiPlusScraper = AubiPlusScraper;
}

// ─── Initialize Scraper ──────────────────────────────────────────────────────────
if (typeof window !== "undefined" && typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id) {
  if (!window._aubiPlusScraperInstance) {
    window._aubiPlusScraperInstance = new AubiPlusScraper();
    window._aubiPlusScraperInstance.init();
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { AubiPlusScraper };
}
