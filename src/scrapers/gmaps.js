import { BaseScraper } from "../core/base_scraper.js";
import { decodeHtmlEntities, parseHtml, resolveHref, sleep, waitForElement } from "../core/dom.js";
import { extractEmailFromHtml } from "../core/email.js";
import { cleanCompanyUrl, isValidCompanyUrl, normalizePhoneCandidate } from "../core/extractors.js";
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
    this.currentKeyword = "";
    this.BATCH_SIZE = 4;
    this._seenGmapsDomKeys = new Set();
  }

  _splitSearchQuery(rawQuery) {
    const clean = (rawQuery || "").trim();
    if (!clean) return { keyword: "", city: "" };

    const inIndex = clean.toLowerCase().lastIndexOf(" in ");
    if (inIndex !== -1) {
      return {
        keyword: clean.substring(0, inIndex).trim(),
        city: clean.substring(inIndex + 4).trim(),
      };
    }

    const prefixCityMatch = clean.match(
      /^(.+?)\s+((?:Bad|Sankt|St\.|Schw[äa]bisch|Gro[ßs]|Klein|Neu|Alt)\s+\S+)$/i
    );
    if (prefixCityMatch) {
      return {
        keyword: prefixCityMatch[1].trim(),
        city: prefixCityMatch[2].trim(),
      };
    }

    const lastSpace = clean.lastIndexOf(" ");
    if (lastSpace !== -1) {
      return {
        keyword: clean.substring(0, lastSpace).trim(),
        city: clean.substring(lastSpace + 1).trim(),
      };
    }
    return { keyword: clean, city: "" };
  }

  extractKwAndCity() {
    if (this._startOpts && this._startOpts.queueKeyword && this._startOpts.queueCity) {
      return {
        keyword: this._startOpts.queueKeyword.trim(),
        city: this._startOpts.queueCity.trim(),
      };
    }

    let searchStr = "";
    let pathname = "";
    try {
      if (typeof window !== "undefined" && window.location) {
        searchStr = window.location.search || "";
        pathname = window.location.pathname || new URL(window.location.href).pathname;
      }
    } catch {}

    const urlParams = new URLSearchParams(searchStr);
    const kwParam = urlParams.get("kw");
    const ciParam = urlParams.get("ci");
    if (kwParam || ciParam) {
      return {
        keyword: (kwParam || "").trim(),
        city: (ciParam || "").trim(),
      };
    }

    const query = urlParams.get("query") || urlParams.get("q") || "";

    if (query) {
      return this._splitSearchQuery(query);
    }
    if (pathname) {
      const parts = pathname.split("/");
      const searchIndex = parts.indexOf("search");
      if (searchIndex !== -1 && parts[searchIndex + 1]) {
        const decodedSearch = decodeURIComponent(parts[searchIndex + 1].replace(/\+/g, " "));
        return this._splitSearchQuery(decodedSearch);
      }
    }
    return { keyword: "", city: "" };
  }

  async countResults() {
    let { keyword, city } = this.extractKwAndCity();

    if (!keyword || !city) {
      const stored = await StorageHelper.get(["lastGmapsKw", "lastGmapsCity"]);
      if (!keyword && stored.lastGmapsKw) keyword = stored.lastGmapsKw;
      if (!city && stored.lastGmapsCity) city = stored.lastGmapsCity;
    }

    this.currentKeyword = keyword || "";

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

    const acceptWebsite = (candidate) =>
      candidate && isValidCompanyUrl(candidate, "dasoertliche.de") ? cleanCompanyUrl(candidate) : "";

    const doc = parseHtml(rawHtml);

    if (doc) {
      const wwwLinks = doc.querySelectorAll(".hitlnk_www, .hitlnk_homepage, a.hitlnk_www_detail, a.website_link");
      for (const wwwLink of wwwLinks) {
        const href = wwwLink.getAttribute("href") || wwwLink.getAttribute("data-href") || "";
        const valid = acceptWebsite(href);
        if (valid) return valid;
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
          href.startsWith("http")
        ) {
          const valid = acceptWebsite(href);
          if (valid) return valid;
        }
      }
    }

    const urlMatch =
      rawHtml.match(/class="[^"]*(?:www|homepage|website)[^"]*"[^>]*href="(https?:\/\/[^"]+)"/i) ||
      rawHtml.match(/href="(https?:\/\/[^"]+)"[^>]*class="[^"]*(?:www|homepage|website)[^"]*"/i);
    if (urlMatch) {
      const valid = acceptWebsite(urlMatch[1]);
      if (valid) return valid;
    }

    if (doc) {
      const detailContent = doc.querySelector(".detail, .detailblock, #detail, .detail_links");
      if (detailContent) {
        for (const extLink of detailContent.querySelectorAll('a[href^="http"]')) {
          const valid = acceptWebsite(extLink.getAttribute("href") || "");
          if (valid) return valid;
        }
      }
    }

    for (const m of rawHtml.matchAll(
      /<a[^>]*href="(https?:\/\/[^"]+)"[^>]*>(?:[^<]*(?:website|webseite|homepage|zur webseite)[^<]*)<\/a>/gi
    )) {
      const valid = acceptWebsite(m[1]);
      if (valid) return valid;
    }

    return "";
  }

  async onSessionRecovered(session) {
    this.currentPageUrl = session.currentPageUrl || null;
    this.currentHitStartIndex = session.currentHitStartIndex || 0;
    if (session.queueKeyword && session.queueCity) {
      this._startOpts = {
        ...(this._startOpts || {}),
        queueKeyword: session.queueKeyword,
        queueCity: session.queueCity,
      };
    }
    await super.onSessionRecovered(session);
  }

  async saveSession(extra = {}, includeData = true) {
    return super.saveSession(
      {
        currentPageUrl: this.currentPageUrl,
        currentHitStartIndex: this.currentHitStartIndex,
        queueKeyword: this._startOpts?.queueKeyword || "",
        queueCity: this._startOpts?.queueCity || "",
        ...extra,
      },
      includeData
    );
  }

  reset() {
    this.currentPageUrl = null;
    this.currentHitStartIndex = 0;
    this._seenGmapsDomKeys.clear();
    return super.reset();
  }

  hasGoogleMapsDom(doc = typeof document !== "undefined" ? document : null) {
    if (!doc || typeof doc.querySelector !== "function") return false;
    return Boolean(
      doc.querySelector('[role="feed"], a.hfpxzc, [role="article"], a[data-item-id="authority"], h1.DUwDvf')
    );
  }

  extractActiveGoogleMapsPanel(doc = typeof document !== "undefined" ? document : null) {
    if (!doc || typeof doc.querySelector !== "function") return null;

    const nameEl =
      doc.querySelector("h1.DUwDvf") ||
      doc.querySelector("h1.fontHeadlineLarge") ||
      doc.querySelector('[role="main"] h1');
    const company = nameEl ? nameEl.textContent.trim() : "";

    const webEl =
      doc.querySelector('a[data-item-id="authority"]') ||
      doc.querySelector('a[aria-label*="Website:"]') ||
      doc.querySelector('a[aria-label*="Webseite:"]');
    const website = webEl ? (webEl.getAttribute("href") || "").trim() : "";

    const addrEl =
      doc.querySelector('button[data-item-id="address"]') ||
      doc.querySelector('[data-item-id^="address"]');
    const rawAddress = addrEl
      ? addrEl.getAttribute("aria-label") || addrEl.textContent || ""
      : "";
    const address = rawAddress.replace(/^(?:Adresse|Address)\s*:\s*/i, "").trim();

    const phoneEl =
      doc.querySelector('button[data-item-id^="phone:"]') ||
      doc.querySelector('a[href^="tel:"]');
    const rawPhone = phoneEl
      ? phoneEl.getAttribute("href")?.startsWith("tel:")
        ? phoneEl.getAttribute("href").replace(/^tel:/i, "")
        : phoneEl.getAttribute("aria-label") || phoneEl.textContent || ""
      : "";
    const phone = normalizePhoneCandidate(rawPhone);

    if (!company && !website) return null;
    return {
      company,
      website,
      address,
      phone,
      link: (typeof window !== "undefined" && window.location ? window.location.href : "") || website,
    };
  }

  extractGoogleMapsCardData(cardEl) {
    if (!cardEl) return null;
    const container =
      (typeof cardEl.closest === "function" && (cardEl.closest('[role="article"]') || cardEl.closest(".Nv2PK"))) ||
      cardEl;

    const anchor = cardEl.matches && cardEl.matches("a.hfpxzc")
      ? cardEl
      : container.querySelector && container.querySelector("a.hfpxzc");

    const titleEl = container.querySelector && container.querySelector(".qBF1Pd, .fontHeadlineSmall, h2, h3");
    const company =
      (anchor && anchor.getAttribute("aria-label")) ||
      (titleEl && titleEl.textContent) ||
      "";
    const cleanCompany = company.trim();
    if (!cleanCompany) return null;

    const rawPlaceHref = anchor ? anchor.getAttribute("href") || "" : "";
    const placeLink = rawPlaceHref ? resolveHref(rawPlaceHref, "https://www.google.com") : "";

    const inlineWebsiteEl =
      container.querySelector &&
      (container.querySelector('a[data-value="Website"], a[aria-label*="Website"], a[aria-label*="Webseite"]') ||
        Array.from(container.querySelectorAll('a[href^="http"]')).find((a) => {
          const h = (a.getAttribute("href") || "").toLowerCase();
          return h && !h.includes("google.") && !h.includes("gstatic.");
        }));
    const website = inlineWebsiteEl ? (inlineWebsiteEl.getAttribute("href") || "").trim() : "";

    const inlinePhoneEl = container.querySelector && container.querySelector('a[href^="tel:"], .UsdlK');
    let phone = "";
    if (inlinePhoneEl) {
      const telHref = inlinePhoneEl.getAttribute && inlinePhoneEl.getAttribute("href");
      const rawPhone =
        telHref && /^tel:/i.test(telHref) ? telHref.replace(/^tel:/i, "") : inlinePhoneEl.textContent || "";
      phone = normalizePhoneCandidate(rawPhone);
    }

    const explicitAddrEl = container.querySelector && container.querySelector("[data-item-id='address']");
    let address = explicitAddrEl ? explicitAddrEl.textContent.trim() : "";
    if (!address && container.querySelectorAll) {
      const spanTexts = Array.from(container.querySelectorAll(".W4Efsd span"))
        .map((el) => (el.textContent || "").trim())
        .filter((t) => {
          if (!t || t === "·" || t.length < 4) return false;
          if (/^\d+(?:[.,]\d+)?(?:\s*\(\d[\d.]*\))?$/.test(t)) return false;
          if (/^(?:geöffnet|geschlossen|open|closed|rund um die uhr)/i.test(t)) return false;
          return true;
        });
      address =
        spanTexts.find((t) => /\b\d{4,5}\b/.test(t)) ||
        spanTexts.find(
          (t) =>
            /(?:str|straße|strasse|weg|platz|allee|ring|damm|gasse|hof|am\s|im\s)/i.test(t) &&
            /\d/.test(t)
        ) ||
        "";
    }

    const inlineEmail = extractEmailFromHtml(container.innerHTML || "", "google.com");

    return {
      company: cleanCompany,
      address,
      phone,
      website,
      email: inlineEmail,
      link: placeLink || website,
      clickTarget: anchor || container,
    };
  }

  async scrapeGoogleMapsDom() {
    if (typeof document === "undefined" || !this.hasGoogleMapsDom(document)) return 0;

    console.log("[GMaps DOM Fallback] Scanning Google Maps DOM for business leads...");
    this.sendProgress("Scanning Google Maps DOM...");

    let addedTotal = 0;
    const seenCardRefs = new Set();
    const maxScrolls = Math.min(Math.max(Math.ceil((this.targetLimit || 50) / 5), 5), 30);
    let prevScrollHeight = 0;
    let stagnantScrolls = 0;

    for (let scrollAttempt = 0; scrollAttempt < maxScrolls && this.canContinue(); scrollAttempt++) {
      if (!(await this.waitIfPaused())) return addedTotal;

      const rawNodes = Array.from(
        document.querySelectorAll('[role="feed"] [role="article"], [role="feed"] a.hfpxzc, a.hfpxzc')
      );

      const cards = [];
      for (const node of rawNodes) {
        const container =
          (typeof node.closest === "function" && (node.closest('[role="article"]') || node.closest(".Nv2PK"))) ||
          node;
        if (seenCardRefs.has(container)) continue;
        seenCardRefs.add(container);
        cards.push(node);
      }

      if (cards.length > 0) {
        stagnantScrolls = 0;
        this.markCandidatesSeen(cards.length, document);

        for (const card of cards) {
          if (!this.canContinue()) break;
          if (!(await this.waitIfPaused())) return addedTotal;

          const cardInfo = this.extractGoogleMapsCardData(card);
          if (!cardInfo) continue;

          const domKey = `${cardInfo.company.toLowerCase()}|${cardInfo.link}`;
          if (this._seenGmapsDomKeys.has(domKey)) continue;
          this._seenGmapsDomKeys.add(domKey);

          this.processedHits++;
          this.sendProgress(`Maps DOM: ${cardInfo.company}`);

          let { website, address, phone, email, link } = cardInfo;
          const needsDetailPanel =
            !email && (!website || !address || !/\b\d{4,5}\b/.test(address) || !phone);

          if (needsDetailPanel && cardInfo.clickTarget && typeof cardInfo.clickTarget.click === "function") {
            const normName = (s) => (s || "").replace(/\s+/g, " ").trim().toLowerCase();
            const expectedName = normName(cardInfo.company);
            cardInfo.clickTarget.click();
            await waitForElement(
              () => {
                const h = document.querySelector("h1.DUwDvf, h1.fontHeadlineLarge, [role='main'] h1");
                return h && normName(h.textContent) === expectedName ? h : null;
              },
              1500
            );
            const panelInfo = this.extractActiveGoogleMapsPanel(document);
            if (panelInfo && panelInfo.company && normName(panelInfo.company) === expectedName) {
              website = website || panelInfo.website;
              address = address || panelInfo.address;
              phone = phone || panelInfo.phone;
              link = link || panelInfo.link;
            }
          }

          if (!email && website) {
            email = await this.fallbackDeepEmailLookup(website, "Google Maps DOM");
          }

          if (email) {
            const added = this.addLead(
              {
                company: cardInfo.company,
                jobTitle: this.currentKeyword || "",
                address,
                phone,
                email,
                link: link || website,
                website: website || "",
              },
              true
            );
            if (added) addedTotal++;
          }

          await sleep(120);
        }
      } else if (scrollAttempt === 0) {
        const panelInfo = this.extractActiveGoogleMapsPanel(document);
        if (panelInfo) {
          this.markCandidatesSeen(1, document);
          this.processedHits++;
          let email = "";
          if (panelInfo.website) {
            email = await this.fallbackDeepEmailLookup(panelInfo.website, "Google Maps DOM");
          }
          if (email && this.addLead({ ...panelInfo, jobTitle: this.currentKeyword || "", email }, true)) {
            addedTotal++;
          }
        }
        break;
      }

      if (!this.canContinue()) break;
      const feed = document.querySelector('[role="feed"]');
      const endOfList =
        feed && /(?:ende der liste|reached the end)/i.test(feed.textContent || "");
      if (endOfList) break;

      if (feed && typeof feed.scrollTop === "number" && feed.scrollHeight > feed.scrollTop) {
        if (cards.length === 0 && feed.scrollHeight === prevScrollHeight) {
          stagnantScrolls++;
          if (stagnantScrolls >= 2) break;
        }
        prevScrollHeight = feed.scrollHeight;
        feed.scrollTop = feed.scrollHeight;
        await sleep(900);
      } else {
        break;
      }
    }

    return addedTotal;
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
      const phone = phoneElem ? normalizePhoneCandidate(phoneElem.textContent) : "";

      if (href) {
        const detailUrl = resolveHref(href, "https://www.dasoertliche.de");

        this.processedHits++;
        this.sendProgress(`Checked ${this.processedHits} hits... Scanning ${company}`);
        await sleep(Math.random() * 80 + 20);

        let email = extractEmailFromHtml(hit.innerHTML, "dasoertliche.de");
        let websiteUrl = this.extractWebsiteUrl(hit.innerHTML);

        if (!email) {
          const detailResp = await chrome.runtime.sendMessage({
            action: "fetch_text",
            url: detailUrl,
          });
          if (detailResp && detailResp.success) {
            const rawHtml = detailResp.text;
            email = extractEmailFromHtml(rawHtml, "dasoertliche.de");
            websiteUrl = this.extractWebsiteUrl(rawHtml) || websiteUrl;

            if (!email && websiteUrl) {
              email = await this.fallbackDeepEmailLookup(websiteUrl, "GMaps");
            }
          }
        }

        if (email) {
          this.addLead(
            {
              company,
              jobTitle: this.currentKeyword || "",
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
    if (this._startOpts && this._startOpts.queueKeyword && this._startOpts.queueCity) {
      this.currentPageUrl = null;
      this.currentHitStartIndex = 0;
    }
    let { keyword, city } = this.extractKwAndCity();

    if (!keyword || !city) {
      const stored = await StorageHelper.get(["lastGmapsKw", "lastGmapsCity"]);
      if (!keyword && stored.lastGmapsKw) keyword = stored.lastGmapsKw;
      if (!city && stored.lastGmapsCity) city = stored.lastGmapsCity;
    }

    this.currentKeyword = keyword || "";

    let dasOertlicheFailed = false;
    let dasOertlicheSawHits = false;

    if (!keyword || !city) {
      const domFound = await this.scrapeGoogleMapsDom();
      if (!this._sawAnyCandidate && domFound === 0) {
        safeSendMessage({
          action: "error",
          tabId: this.tabId,
          message: "Could not detect keyword and city. Please search using the popup's Google Maps tab.",
        });
        this.stop();
        return;
      }
      await this.finish();
      return;
    }

    console.log(`[GMaps] Starting background scrape for: Keyword=${keyword}, City=${city}`);

    if (!this.currentPageUrl) {
      this.currentPageUrl = `https://www.dasoertliche.de/?kw=${encodeURIComponent(
        keyword
      )}&ci=${encodeURIComponent(city)}&form_name=search_nat`;
    }

    const visitedPageUrls = new Set();
    while (this.currentPageUrl && this.canContinue()) {
      if (!(await this.waitIfPaused())) return;
      if (visitedPageUrls.has(this.currentPageUrl)) {
        console.log("[DasÖrtliche] Pagination reached already-visited URL, stopping.");
        break;
      }
      visitedPageUrls.add(this.currentPageUrl);

      console.log(`[DasÖrtliche] Fetching list page: ${this.currentPageUrl}`);

      const response = await chrome.runtime.sendMessage({
        action: "fetch_text",
        url: this.currentPageUrl,
      });
      if (!response || !response.success) {
        console.error(`[DasÖrtliche] Failed to fetch list page:`, response ? response.error : "No response");
        dasOertlicheFailed = true;
        break;
      }

      const doc = parseHtml(response.text);

      const ortsLink = doc.querySelector('a[href*="zvo_ok=1"]');
      if (ortsLink && !doc.querySelector(".hit")) {
        const nextUrl = resolveHref(
          decodeHtmlEntities(ortsLink.getAttribute("href")),
          "https://www.dasoertliche.de"
        );
        if (!nextUrl || visitedPageUrls.has(nextUrl)) {
          break;
        }
        this.currentPageUrl = nextUrl;
        continue;
      }

      const hitsArray = Array.from(doc.querySelectorAll(".hit"));
      this.markCandidatesSeen(hitsArray.length, doc);
      if (hitsArray.length > 0) {
        dasOertlicheSawHits = true;
      }

      const hitBaseOffset = this.currentHitStartIndex;
      const pendingHits = hitsArray.slice(hitBaseOffset);
      const batchResult = await this.processBatch(pendingHits, {
        batchSize: this.BATCH_SIZE,
        adaptiveRemaining: true,
        onChunkStart: async (relativeIdx) => {
          this.currentHitStartIndex = hitBaseOffset + relativeIdx;
          if (this.isPaused) {
            await this.saveSession({}, false);
          }
        },
        worker: async (hit) => {
          await this.processHit(hit);
        },
      });
      if (batchResult.pausedOut) return;
      if (!this.canContinue()) break;

      this.currentHitStartIndex = 0;

      const nextPageLink =
        doc.querySelector('.paging a[title*="chsten"], .paging a[rel="next"]') ||
        Array.from(doc.querySelectorAll(".paging a")).find((a) =>
          ["›", "»"].includes((a.textContent || "").trim())
        );

      if (nextPageLink) {
        const nextUrl = resolveHref(
          decodeHtmlEntities(nextPageLink.getAttribute("href")),
          "https://www.dasoertliche.de"
        );
        this.currentPageUrl = nextUrl && !visitedPageUrls.has(nextUrl) ? nextUrl : null;
      } else {
        this.currentPageUrl = null;
      }

      await sleep(200);
    }

    if (
      this.canContinue() &&
      (dasOertlicheFailed || !dasOertlicheSawHits || this.hasGoogleMapsDom())
    ) {
      await this.scrapeGoogleMapsDom();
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
