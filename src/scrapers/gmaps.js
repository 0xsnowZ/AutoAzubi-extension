import { BaseScraper } from "../core/base_scraper.js";
import { decodeHtmlEntities, parseHtml, resolveHref, sleep } from "../core/dom.js";
import { extractEmailFromHtml } from "../core/email.js";
import { safeSendMessage } from "../core/messaging.js";
import { StorageHelper } from "../core/storage.js";

export class GMapsScraper extends BaseScraper {
  constructor() {
    super({
      portalSource: "Google Maps",
      sessionKey: "gmapsScrapingSession",
    });

    this.currentPageUrl = null;
    this.currentHitStartIndex = 0;
    this.BATCH_SIZE = 4;
  }

  extractKwAndCity() {
    let searchStr = "";
    let pathname = "";
    try {
      if (typeof window !== "undefined" && window.location) {
        searchStr = window.location.search || "";
        pathname = window.location.pathname || new URL(window.location.href).pathname;
      }
    } catch {}

    const urlParams = new URLSearchParams(searchStr);
    const query = urlParams.get("query") || "";

    let keyword = "";
    let city = "";

    const inIndex = query.toLowerCase().lastIndexOf(" in ");
    if (inIndex !== -1) {
      keyword = query.substring(0, inIndex).trim();
      city = query.substring(inIndex + 4).trim();
    } else if (query) {
      const lastSpace = query.lastIndexOf(" ");
      if (lastSpace !== -1) {
        keyword = query.substring(0, lastSpace).trim();
        city = query.substring(lastSpace + 1).trim();
      } else {
        keyword = query.trim();
      }
    } else if (pathname) {
      const parts = pathname.split("/");
      const searchIndex = parts.indexOf("search");
      if (searchIndex !== -1 && parts[searchIndex + 1]) {
        const decodedSearch = decodeURIComponent(parts[searchIndex + 1].replace(/\+/g, " "));
        const pathInIndex = decodedSearch.toLowerCase().lastIndexOf(" in ");
        if (pathInIndex !== -1) {
          keyword = decodedSearch.substring(0, pathInIndex).trim();
          city = decodedSearch.substring(pathInIndex + 4).trim();
        } else {
          const lastSpace = decodedSearch.lastIndexOf(" ");
          if (lastSpace !== -1) {
            keyword = decodedSearch.substring(0, lastSpace).trim();
            city = decodedSearch.substring(lastSpace + 1).trim();
          } else {
            keyword = decodedSearch.trim();
          }
        }
      }
    }
    return { keyword, city };
  }

  async countResults() {
    let { keyword, city } = this.extractKwAndCity();

    if (!keyword || !city) {
      const stored = await StorageHelper.get(["lastGmapsKw", "lastGmapsCity"]);
      if (!keyword && stored.lastGmapsKw) keyword = stored.lastGmapsKw;
      if (!city && stored.lastGmapsCity) city = stored.lastGmapsCity;
    }

    if (!keyword || !city) return "?";

    const searchUrl = `https://www.dasoertliche.de/?kw=${encodeURIComponent(keyword)}&ci=${encodeURIComponent(
      city
    )}&form_name=search_nat`;

    try {
      let response = await chrome.runtime.sendMessage({
        action: "fetch_text",
        url: searchUrl,
      });
      if (response && response.success) {
        let doc = parseHtml(response.text);

        const ortsLink = doc.querySelector('a[href*="zvo_ok=1"]');
        if (ortsLink && !doc.querySelector(".sttrefferanz")) {
          const redirectUrl = resolveHref(
            decodeHtmlEntities(ortsLink.getAttribute("href")),
            "https://www.dasoertliche.de"
          );
          response = await chrome.runtime.sendMessage({
            action: "fetch_text",
            url: redirectUrl,
          });
          if (response && response.success) {
            doc = parseHtml(response.text);
          }
        }

        const trefferanz = doc.querySelector(".sttrefferanz");
        if (trefferanz) {
          const text = trefferanz.textContent;
          const matches = text.match(/[\d.]+/);
          if (matches) {
            const numberStr = matches[0].replace(/\./g, "");
            return parseInt(numberStr, 10) || "?";
          }
        }
        return "0";
      }
    } catch (e) {
      console.error("[GMaps] Error counting results:", e);
    }
    return "?";
  }

  extractWebsiteUrl(rawHtml) {
    if (!rawHtml) return "";

    const doc = parseHtml(rawHtml);

    if (doc) {
      const wwwLink = doc.querySelector(".hitlnk_www, .hitlnk_homepage, a.hitlnk_www_detail, a.website_link");
      if (wwwLink) {
        const href = wwwLink.getAttribute("href") || wwwLink.getAttribute("data-href") || "";
        if (href && !href.includes("dasoertliche.de")) return href;
      }

      const allLinks = doc.querySelectorAll("a");
      for (const link of allLinks) {
        const text = (link.textContent || "").trim().toLowerCase();
        const href = link.getAttribute("href") || "";
        if (
          (text.includes("website") ||
            text.includes("webseite") ||
            text.includes("homepage") ||
            text.includes("www")) &&
          href.startsWith("http") &&
          !href.includes("dasoertliche.de")
        ) {
          return href;
        }
      }
    }

    const urlMatch =
      rawHtml.match(/class="[^"]*(?:www|homepage|website)[^"]*"[^>]*href="(https?:\/\/(?!www\.dasoertliche\.de)[^"]+)"/i) ||
      rawHtml.match(/href="(https?:\/\/(?!www\.dasoertliche\.de)[^"]+)"[^>]*class="[^"]*(?:www|homepage|website)[^"]*"/i);
    if (urlMatch) return urlMatch[1];

    if (doc) {
      const detailContent = doc.querySelector(".detail, .detailblock, #detail, .detail_links");
      if (detailContent) {
        const extLink = detailContent.querySelector('a[href^="http"]:not([href*="dasoertliche.de"])');
        if (extLink) return extLink.getAttribute("href");
      }
    }

    const genericLink = rawHtml.match(
      /<a[^>]*href="(https?:\/\/(?!www\.dasoertliche\.de|www\.google|schema\.org)[^"]+)"[^>]*>(?:[^<]*(?:website|webseite|homepage|zur webseite)[^<]*)<\/a>/i
    );
    if (genericLink) return genericLink[1];

    return "";
  }

  async onSessionRecovered(session) {
    this.currentPageUrl = session.currentPageUrl || null;
    this.currentHitStartIndex = session.currentHitStartIndex || 0;
    await super.onSessionRecovered(session);
  }

  async saveSession(extra = {}, includeData = true) {
    return super.saveSession(
      {
        currentPageUrl: this.currentPageUrl,
        currentHitStartIndex: this.currentHitStartIndex,
        ...extra,
      },
      includeData
    );
  }

  reset() {
    this.currentPageUrl = null;
    this.currentHitStartIndex = 0;
    return super.reset();
  }

  async processHit(hit) {
    if (!this.canContinue()) return;

    try {
      const nameLink = hit.querySelector(".hitlnk_name");
      if (!nameLink) return;

      const company = nameLink.textContent.trim();
      const href = nameLink.getAttribute("href");

      const addressElem = hit.querySelector("address");
      const address = addressElem ? addressElem.textContent.trim().replace(/\s+/g, " ") : "";

      const phoneElem = hit.querySelector(".phoneblock");
      const phone = phoneElem ? phoneElem.textContent.trim().replace(/\s+/g, " ") : "";

      if (href) {
        const detailUrl = resolveHref(href, "https://www.dasoertliche.de");

        this.processedHits++;
        this.sendProgress(`Checked ${this.processedHits} hits... Scanning ${company}`);
        await sleep(Math.random() * 80 + 20);

        let email = extractEmailFromHtml(hit.innerHTML, "dasoertliche.de");
        let websiteUrl = "";

        if (!email) {
          const detailResp = await chrome.runtime.sendMessage({
            action: "fetch_text",
            url: detailUrl,
          });
          if (detailResp && detailResp.success) {
            const rawHtml = detailResp.text;
            email = extractEmailFromHtml(rawHtml, "dasoertliche.de");
            websiteUrl = this.extractWebsiteUrl(rawHtml);

            if (!email && websiteUrl) {
              email = await this.fallbackDeepEmailLookup(websiteUrl, "GMaps");
            }
          }
        }

        if (email) {
          this.addLead(
            {
              company,
              address,
              phone,
              email,
              link: detailUrl,
              website: websiteUrl || "",
            },
            true
          );
        }
      }
    } catch (e) {
      console.error("[GMaps] Error processing company hit:", e);
    }
  }

  async scrape() {
    let { keyword, city } = this.extractKwAndCity();

    if (!keyword || !city) {
      const stored = await StorageHelper.get(["lastGmapsKw", "lastGmapsCity"]);
      if (!keyword && stored.lastGmapsKw) keyword = stored.lastGmapsKw;
      if (!city && stored.lastGmapsCity) city = stored.lastGmapsCity;
    }

    if (!keyword || !city) {
      safeSendMessage({
        action: "error",
        tabId: this.tabId,
        message: "Could not detect keyword and city. Please search using the popup's Google Maps tab.",
      });
      this.stop();
      return;
    }

    console.log(`[GMaps] Starting background scrape for: Keyword=${keyword}, City=${city}`);

    if (!this.currentPageUrl) {
      this.currentPageUrl = `https://www.dasoertliche.de/?kw=${encodeURIComponent(
        keyword
      )}&ci=${encodeURIComponent(city)}&form_name=search_nat`;
    }

    while (this.currentPageUrl && this.canContinue()) {
      if (!(await this.waitIfPaused())) return;

      console.log(`[DasÖrtliche] Fetching list page: ${this.currentPageUrl}`);

      const response = await chrome.runtime.sendMessage({
        action: "fetch_text",
        url: this.currentPageUrl,
      });
      if (!response || !response.success) {
        console.error(`[DasÖrtliche] Failed to fetch list page:`, response ? response.error : "No response");
        break;
      }

      const doc = parseHtml(response.text);

      const ortsLink = doc.querySelector('a[href*="zvo_ok=1"]');
      if (ortsLink && !doc.querySelector(".hit")) {
        this.currentPageUrl = resolveHref(
          decodeHtmlEntities(ortsLink.getAttribute("href")),
          "https://www.dasoertliche.de"
        );
        continue;
      }

      const hitsArray = Array.from(doc.querySelectorAll(".hit"));
      let pausedMidPage = false;

      for (let i = this.currentHitStartIndex; i < hitsArray.length; ) {
        if (!this.canContinue()) break;

        if (this.isPaused) {
          this.currentHitStartIndex = i;
          pausedMidPage = true;
          await this.saveSession({}, false);
          break;
        }

        const remaining = this.targetLimit - this.portalCount;
        if (remaining <= 0) break;

        const effectiveBatch = remaining <= this.BATCH_SIZE ? 1 : this.BATCH_SIZE;
        const chunk = hitsArray.slice(i, i + Math.min(effectiveBatch, Math.max(remaining, 1)));
        i += chunk.length || 1;

        await Promise.allSettled(
          chunk.map((hit) => {
            if (!this.canContinue()) return Promise.resolve();
            return this.processHit(hit);
          })
        );

        await this.saveSession({}, false);
      }

      if (!this.canContinue()) break;
      if (pausedMidPage) continue;

      this.currentHitStartIndex = 0;

      const nextPageLink =
        doc.querySelector('.paging a[title*="chsten"]') ||
        Array.from(doc.querySelectorAll(".paging a")).find((a) => a.textContent.trim() === "›");

      if (nextPageLink) {
        this.currentPageUrl = resolveHref(
          decodeHtmlEntities(nextPageLink.getAttribute("href")),
          "https://www.dasoertliche.de"
        );
      } else {
        this.currentPageUrl = null;
      }

      await sleep(200);
    }

    await this.finish();
  }
}

if (typeof window !== "undefined" && typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id) {
  if (!window._gmapsScraperInstance) {
    window._gmapsScraperInstance = new GMapsScraper();
    window._gmapsScraperInstance.init();
  }
}
