import { BaseScraper } from "../core/base_scraper.js";
import { fetchWithRetry } from "../core/crawler.js";
import { decodeHtmlEntities, parseHtml, resolveHref, sleep, waitForElement } from "../core/dom.js";
import { extractEmailFromHtml } from "../core/email.js";
import {
  extractAddressFromDoc,
  extractCompanyFromDoc,
  extractJobTitleFromDoc,
  extractPhoneFromHtml,
  normalizePhoneCandidate,
  resolveCompanyWebsite,
} from "../core/extractors.js";

export class AubiPlusScraper extends BaseScraper {
  constructor() {
    super({
      portalSource: "Aubi-Plus.de",
      sessionKey: "aubiplusScrapingSession",
    });

    this.seenUrls = new Set();
    this.currentPage = 1;
    this.currentPageUrl = "";
    this._pageCompleted = false;
    this.emptyPageCount = 0;
    this.dryPageCount = 0;
    this.MAX_EMPTY_PAGES = 10;
    this.MAX_DRY_PAGES = 20;
    this.BATCH_SIZE = 5;
  }

  async reset() {
    this.currentPage = 1;
    this.currentPageUrl = "";
    this._pageCompleted = false;
    this.seenUrls.clear();
    this.emptyPageCount = 0;
    this.dryPageCount = 0;
    await super.reset();
  }

  async applyFilters() {
    const existingCheckbox = document.querySelector("#fTyp_ausbildung");
    if (existingCheckbox && existingCheckbox.checked) {
      return;
    }
    const dropdownBtn = await waitForElement(".btn-filter", 1200);
    if (dropdownBtn) {
      dropdownBtn.click();
      const ausbildungCheckbox = await waitForElement("#fTyp_ausbildung", 2000);
      const ausbildungLabel = document.querySelector('label[for="fTyp_ausbildung"]');
      if (ausbildungCheckbox && ausbildungLabel && !ausbildungCheckbox.checked) {
        ausbildungLabel.click();
        await sleep(800);
      }
    }
  }

  async onSessionRecovered(session) {
    this.currentPage = session.currentPage || 1;
    this.currentPageUrl = session.currentPageUrl || "";
    this._pageCompleted = Boolean(session.pageCompleted);
    this.seenUrls = new Set(session.seenUrls || []);
    await super.onSessionRecovered(session);
  }

  async saveSession(extra = {}, includeData = true) {
    return super.saveSession(
      {
        currentPage: this.currentPage,
        currentPageUrl: this.currentPageUrl || (typeof window !== "undefined" ? window.location.href : ""),
        pageCompleted: this._pageCompleted,
        seenUrls: Array.from(this.seenUrls),
        ...extra,
      },
      includeData
    );
  }

  async countResults() {
    const titleEl =
      document.querySelector(".mb-0.pe-5.pe-sm-0.text-md-center.suchmaschine-title") ||
      document.querySelector(".suchmaschine-title");
    if (titleEl) {
      const dangerSpan = titleEl.querySelector(".text-danger");
      if (dangerSpan) {
        const numText = (dangerSpan.innerText || dangerSpan.textContent || "").replace(/\D/g, "");
        const num = parseInt(numText, 10);
        return isNaN(num) ? 0 : num;
      }
    }
    return 0;
  }

  async scrape() {
    if (this.currentPage === 1 && !this.currentPageUrl) {
      await this.applyFilters();
      await sleep(1000);
    }

    for (const item of this.scrapedData) {
      if (item.link) this.seenUrls.add(item.link);
    }

    let docToSearch = document;
    let needsNextNavigation = false;
    const visitedPageUrls = new Set();

    if (this.currentPage > 1 && this.currentPageUrl && typeof fetchWithRetry === "function") {
      try {
        console.log(`[AubiPlus] Resuming at page ${this.currentPage}: ${this.currentPageUrl}`);
        visitedPageUrls.add(this.currentPageUrl);
        const res = await fetchWithRetry(this.currentPageUrl);
        if (res && res.ok) {
          const text = await res.text();
          docToSearch = parseHtml(text);
          needsNextNavigation = this._pageCompleted;
        } else {
          console.warn(`[AubiPlus] Could not resume page ${this.currentPage} (${res?.status}).`);
          await this.finish({ totalChecked: this.processedHits || this.seenUrls.size || this.portalCount });
          return;
        }
      } catch (e) {
        console.error("[AubiPlus] Error resuming at pageUrl:", e);
        await this.finish({ totalChecked: this.processedHits || this.seenUrls.size || this.portalCount });
        return;
      }
    }

    while (this.canContinue()) {
      if (!(await this.waitIfPaused())) return;

      if (this.currentPage > 1 && needsNextNavigation) {
        const nextBtn =
          docToSearch.querySelector('li.page-item:not(.disabled) a[rel="next"], a[rel="next"]') ||
          docToSearch.querySelector('li.page-item:not(.disabled) a.page-link[aria-label*="Next" i]') ||
          docToSearch.querySelector('li.page-item:not(.disabled) a.page-link[aria-label*="Weiter" i]') ||
          Array.from(docToSearch.querySelectorAll("ul.pagination li.page-item:not(.disabled) a.page-link")).find(
            (a) =>
              (a.textContent || "").includes("»") ||
              (a.textContent || "").includes("Weiter") ||
              (a.textContent || "").includes("Nächste")
          );

        const rawHref = nextBtn ? (nextBtn.getAttribute("href") || "").trim() : "";
        if (!nextBtn || !rawHref || rawHref === "#" || rawHref.startsWith("javascript:")) {
          console.log("[AubiPlus] No next page button found or reached last page. Pagination ends.");
          break;
        }

        try {
          const nextUrl = resolveHref(rawHref, "https://www.aubi-plus.de");
          if (!nextUrl || visitedPageUrls.has(nextUrl) || nextUrl === this.currentPageUrl) {
            console.log("[AubiPlus] Pagination reached already-visited URL, ending.");
            break;
          }
          visitedPageUrls.add(nextUrl);
          console.log("[AubiPlus] Fetching next page: ", nextUrl);
          this.sendProgress(`Loading page ${this.currentPage}...`);
          const res = await fetchWithRetry(nextUrl);
          if (!res || !res.ok) {
            console.warn(`[AubiPlus] Next page fetch failed (${res?.status}): ${nextUrl}`);
            break;
          }
          const text = await res.text();
          docToSearch = parseHtml(text);
          this.currentPageUrl = nextUrl;
          this._pageCompleted = false;
        } catch (e) {
          console.error("[AubiPlus] Error fetching next page", e);
          break;
        }
      }
      needsNextNavigation = true;

      const cards = docToSearch.querySelectorAll(".my-3.text-primary-dark.overflow-hidden.rounded-3");
      this.markCandidatesSeen(cards.length, docToSearch);
      if (cards.length === 0) {
        console.log("[AubiPlus] No cards found on this page.");
        break;
      }

      const cardUrls = [];
      const queuedOnPage = new Set();
      for (let i = 0; i < cards.length; i++) {
        let linkElement =
          cards[i].querySelector("a.stretched-link") ||
          cards[i].querySelector("h2 a") ||
          cards[i].querySelector('a:not([href="#"])');
        if (cards[i].tagName === "A") linkElement = cards[i];
        if (!linkElement) continue;

        let href = linkElement.href || linkElement.getAttribute("href");
        if (!href) continue;

        href = resolveHref(linkElement.getAttribute("href") || href, "https://www.aubi-plus.de");

        if (!this.seenUrls.has(href) && !queuedOnPage.has(href)) {
          queuedOnPage.add(href);
          cardUrls.push(href);
        }
      }

      if (cardUrls.length === 0) {
        this.emptyPageCount++;
        if (this.emptyPageCount >= this.MAX_EMPTY_PAGES) {
          console.log(`[AubiPlus] No new cards after ${this.MAX_EMPTY_PAGES} pages. Ending.`);
          break;
        }
        this._pageCompleted = true;
        this.currentPage++;
        await this.saveSession({}, false);
        continue;
      }

      this.emptyPageCount = 0;
      const countBefore = this.scrapedData.length;

      const batchResult = await this.processBatch(cardUrls, {
        batchSize: this.BATCH_SIZE,
        isSeen: (href) => this.seenUrls.has(href),
        markSeen: (href) => this.seenUrls.add(href),
        jitterRangeMs: 200,
        worker: async (href) => {
          try {
            const response = await fetchWithRetry(href);
            if (!response || !response.ok) return;
            const text = await response.text();
            const doc = parseHtml(text);

            const companyName =
              extractCompanyFromDoc(doc) ||
              (() => {
                const el = doc.querySelector(".fs-6.mb-0.lh-1");
                return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
              })();

            const address =
              extractAddressFromDoc(doc) ||
              (() => {
                const icons = doc.querySelectorAll(".fa-location-dot");
                for (const icon of icons) {
                  if (icon.nextElementSibling && icon.nextElementSibling.tagName === "SPAN") {
                    return icon.nextElementSibling.textContent.trim();
                  }
                }
                return "";
              })();

            let email = extractEmailFromHtml(text, "aubi-plus.de");
            const website = await resolveCompanyWebsite(doc, "aubi-plus.de");
            const rawDomPhone = (() => {
              const el = doc.querySelector(".phoneNumber");
              return el ? el.textContent : "";
            })();
            const phone = normalizePhoneCandidate(rawDomPhone) || extractPhoneFromHtml(text);

            const contact = (() => {
              const contactMatch = text.match(/<strong>\s*((?:Frau|Herr)\s+[^<]+?)\s*<\/strong>/i);
              if (contactMatch) return decodeHtmlEntities(contactMatch[1]).replace(/\s+/g, " ").trim();
              const altMatch = text.match(/ansprechpartner[^>]*alt="([^"]+)"/i);
              if (altMatch) {
                const candidate = decodeHtmlEntities(altMatch[1]).replace(/\s+/g, " ").trim();
                if (
                  candidate &&
                  !/^(?:ansprechpartner(?:\s*(?:foto|bild|icon))?|foto|portrait|bild|avatar|placeholder|logo)$/i.test(
                    candidate
                  )
                ) {
                  return candidate;
                }
              }
              return "";
            })();

            if (!email && website && this.canContinue()) {
              email = await this.fallbackDeepEmailLookup(website, "AubiPlus");
            }

            if (!this.canContinue()) return;

            if (!email) {
              this.sendProgress(`Checking: ${companyName || "Unknown"} (no email)`);
              return;
            }

            const jobTitle = extractJobTitleFromDoc(doc, companyName);

            this.addLead(
              {
                company: companyName,
                jobTitle,
                email,
                address,
                contact: contact || "",
                link: href,
                website: website || "",
                phone,
              },
              true
            );
          } catch (err) {
            console.error("[AubiPlus] Error fetching details:", err);
          }
        },
      });
      if (batchResult.pausedOut) return;

      if (this.scrapedData.length === countBefore) {
        this.dryPageCount++;
        if (this.dryPageCount >= this.MAX_DRY_PAGES) {
          console.log(`[AubiPlus] Stopping after ${this.MAX_DRY_PAGES} consecutive pages without leads.`);
          break;
        }
      } else {
        this.dryPageCount = 0;
      }

      this._pageCompleted = true;
      this.currentPage++;
      await this.saveSession({}, false);
    }

    await this.finish({ totalChecked: this.processedHits || this.seenUrls.size || this.portalCount });
  }
}

if (typeof window !== "undefined" && typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id) {
  if (!window._aubiPlusScraperInstance) {
    window._aubiPlusScraperInstance = new AubiPlusScraper();
    window._aubiPlusScraperInstance.init();
  }
}

