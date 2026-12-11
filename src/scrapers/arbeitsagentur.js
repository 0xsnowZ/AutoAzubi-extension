import { BaseScraper } from "../core/base_scraper.js";
import { createSvgIcon, decodeHtmlEntities, sleep, waitForElement } from "../core/dom.js";
import { extractEmailFromHtml, isValidEmail } from "../core/email.js";
import { cleanCompanyUrl, isValidCompanyUrl, normalizePhoneCandidate } from "../core/extractors.js";
import { playAudioSafely, safeSendMessage, sleepWithThrottle } from "../core/messaging.js";
import { StorageHelper } from "../core/storage.js";

export class ArbeitsagenturScraper extends BaseScraper {
  constructor() {
    super({
      portalSource: "Arbeitsagentur",
      sessionKey: "arbeitsagenturScrapingSession",
    });

    this.filtersApplied = false;
    this.currentCardIndex = 0;
    this.captchaSound =
      typeof Audio !== "undefined" && typeof chrome !== "undefined" && chrome.runtime?.getURL
        ? new Audio(chrome.runtime.getURL("captcha.mp3"))
        : null;
  }

  async onSessionRecovered(session) {
    this.filtersApplied = session.filtersApplied || false;
    this.currentCardIndex = session.currentCardIndex || 0;

    const waitingForCaptcha = await StorageHelper.get("waitingForCaptcha", false);
    if (waitingForCaptcha) {
      console.log("[Arbeitsagentur] Was waiting for captcha — auto-pausing to avoid loop.");
      this.isPaused = true;
      await StorageHelper.setMultiple({
        waitingForCaptcha: false,
        isPaused: true,
      });
      this.sendProgress("⚠ Captcha — tap Resume after solving", "paused");
      return;
    }

    await super.onSessionRecovered(session);
  }

  async saveSession(extra = {}, includeData = true) {
    return super.saveSession(
      {
        filtersApplied: this.filtersApplied,
        currentCardIndex: this.currentCardIndex,
        ...extra,
      },
      includeData
    );
  }

  reset() {
    this.filtersApplied = false;
    this.currentCardIndex = 0;
    StorageHelper.set("waitingForCaptcha", false);
    return super.reset();
  }

  stop() {
    StorageHelper.set("waitingForCaptcha", false);
    return super.stop();
  }

  async countResults() {
    const total = document.getElementById("suchergebnis-h1-anzeige");
    const totalText = total ? (total.innerText || total.textContent || "").replace(/[^0-9]/g, "") : "0";
    return parseInt(totalText, 10) || 0;
  }

  async applyFilter() {
    console.log("[Arbeitsagentur] Checking filter state...");
    const filterToggle = document.getElementById("filter-toggle");
    if (!filterToggle) return;

    const wasExpanded = filterToggle.getAttribute("aria-expanded") === "true";
    if (!wasExpanded) {
      filterToggle.click();
      await waitForElement('input[type="checkbox"][id*="externe"]', 800);
    }

    const extFilter = document.querySelector('input[type="checkbox"][id*="externe"]');
    if (extFilter && !extFilter.checked) {
      console.log("[Arbeitsagentur] Enabling 'no external offers' filter...");
      extFilter.click();
      await sleep(250);

      const applyBtn = document.getElementById("footer-button-modales-slide-in-filter");
      if (applyBtn) {
        console.log("[Arbeitsagentur] Clicking apply filters button...");
        applyBtn.click();
        await sleep(450);
      }
    } else if (!wasExpanded && filterToggle.getAttribute("aria-expanded") === "true") {
      filterToggle.click();
    }
  }

  async handleCaptcha() {
    const captchaForm =
      document.getElementById("captchaForm") ||
      document.querySelector('form[id*="captcha"]') ||
      document.getElementById("kontaktdaten-captcha-input") ||
      document.querySelector('[id*="kontaktdaten-captcha"]');

    if (captchaForm) {
      console.log("[Arbeitsagentur] Captcha detected!");
      captchaForm.scrollIntoView({ behavior: "smooth", block: "center" });

      await this.saveSession({}, false);
      await StorageHelper.set("waitingForCaptcha", true);
      safeSendMessage({ action: "progress", status: "waiting_captcha", tabId: this.tabId });

      let soundInterval = null;
      if (this.settings.notifyCaptcha && this.captchaSound) {
        playAudioSafely(this.captchaSound);
        soundInterval = setInterval(() => {
          const stillExists =
            document.getElementById("captchaForm") ||
            document.querySelector('form[id*="captcha"]') ||
            document.getElementById("kontaktdaten-captcha-input") ||
            document.querySelector('[id*="kontaktdaten-captcha"]');
          if (stillExists && this.isScraping) {
            playAudioSafely(this.captchaSound);
          } else {
            clearInterval(soundInterval);
          }
        }, 4000);
      }

      const notice = document.createElement("div");
      notice.id = "scraper-notice";
      notice.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #161a23;
        color: #f8fafc;
        padding: 0;
        border-radius: 14px;
        z-index: 10000;
        box-shadow: 0 20px 40px rgba(0,0,0,0.5);
        font-family: 'Inter', 'Segoe UI', sans-serif;
        max-width: 340px;
        width: 340px;
        border: 1px solid #2d333f;
        border-top: 3px solid #f59e0b;
        overflow: hidden;
      `;

      const header = document.createElement("div");
      header.style.cssText = "display:flex;align-items:center;gap:14px;padding:20px 20px 0;";

      const iconWrap = document.createElement("div");
      iconWrap.style.cssText =
        "width:44px;height:44px;border-radius:50%;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.25);display:flex;align-items:center;justify-content:center;color:#f59e0b;";
      iconWrap.appendChild(
        createSvgIcon({
          width: 22,
          height: 22,
          children: [["path", { d: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" }]],
        })
      );

      const title = document.createElement("h3");
      title.style.cssText = "margin:0;font-size:16px;font-weight:700;color:#f8fafc;";
      title.textContent = "Captcha Detected";
      header.append(iconWrap, title);

      const body = document.createElement("div");
      body.style.cssText = "padding:10px 20px 20px 78px;";
      const desc = document.createElement("p");
      desc.style.cssText = "margin:0;font-size:13px;color:#94a3b8;line-height:1.5;";
      desc.textContent = "A captcha has appeared. Please solve it manually to continue scraping.";
      const badge = document.createElement("div");
      badge.style.cssText =
        "display:inline-flex;align-items:center;gap:6px;margin-top:12px;padding:5px 10px;background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.15);border-radius:6px;font-size:11px;font-weight:600;color:#f59e0b;text-transform:uppercase;";
      badge.textContent = "Waiting for solve";
      body.append(desc, badge);

      notice.append(header, body);
      document.body.appendChild(notice);

      while (
        this.isScraping &&
        (document.getElementById("captchaForm") ||
          document.querySelector('form[id*="captcha"]') ||
          document.getElementById("kontaktdaten-captcha-input") ||
          document.querySelector('[id*="kontaktdaten-captcha"]'))
      ) {
        await sleep(1000);
      }

      await StorageHelper.set("waitingForCaptcha", false);
      if (soundInterval) clearInterval(soundInterval);
      if (notice) notice.remove();
      return true;
    }
    return false;
  }

  extractInfo() {
    const addressParent = document.getElementById("detail-bewerbung-adresse");
    const mailElement = document.getElementById("detail-bewerbung-mail");
    const phoneElement =
      document.getElementById("detail-bewerbung-telefon-Telefon") ||
      document.getElementById("detail-bewerbung-telefon") ||
      document.querySelector('[id*="detail-bewerbung-telefon"]');
    const descContainer = document.getElementById("detail-beschreibung-text-container");

    const websiteCandidates = [
      document.querySelector("#agdarstellung-websitelink"),
      document.querySelector('[id*="websitelink"]'),
      ...Array.from(document.querySelectorAll('.detail-bewerbung a[href^="http"]')),
    ].filter(Boolean);
    const getLinkHref = (el) => ((el.getAttribute && el.getAttribute("href")) || el.href || "").trim();
    const websiteEl =
      websiteCandidates.find((el) => isValidCompanyUrl(getLinkHref(el), "arbeitsagentur.de")) || null;
    const websiteHref = websiteEl ? cleanCompanyUrl(getLinkHref(websiteEl)) : "";

    if (!mailElement && !descContainer && !websiteHref) {
      return null;
    }

    let company = "";
    let contact = "";
    let address = "";
    let phone = "";

    const decodeEmailCandidate = (raw) => {
      let decoded = (raw || "").trim();
      if (/%[0-9a-f]{2}/i.test(decoded)) {
        try {
          decoded = decodeURIComponent(decoded);
        } catch {
          // Keep original if malformed percent encoding
        }
      }
      return decodeHtmlEntities(decoded).trim().toLowerCase();
    };

    const readPhoneFromEl = (el) => {
      if (!el) return "";
      const href = ((el.getAttribute && el.getAttribute("href")) || el.href || "").trim();
      const raw = /^tel:/i.test(href)
        ? href.replace(/^tel:/i, "")
        : el.innerText || el.textContent || "";
      return normalizePhoneCandidate(raw);
    };

    let email = "";
    if (mailElement) {
      const href = (mailElement.getAttribute && mailElement.getAttribute("href")) || "";
      const mailtoMatch = href.match(/^mailto:([^?\s]+)/i);
      if (mailtoMatch) {
        email = decodeEmailCandidate(mailtoMatch[1]);
      }
      if (!email) {
        email = decodeEmailCandidate(mailElement.innerText || mailElement.textContent || "");
      }
    }
    if (!email && descContainer) {
      email = extractEmailFromHtml(descContainer.innerHTML, "arbeitsagentur.de");
    }

    if (email && !isValidEmail(email)) {
      email = "";
    }

    if (phoneElement) {
      phone = readPhoneFromEl(phoneElement);
    }

    if (addressParent) {
      const html = addressParent.innerHTML || addressParent.textContent || "";
      const lines = html
        .split(/<br\s*\/?>/i)
        .map((l) => decodeHtmlEntities(l.trim().replace(/<.*?>/g, "")).trim())
        .filter((l) => l && !/^(?:deutschland|germany)$/i.test(l));

      const isStreetLine = (line) => {
        if (!line) return false;
        if (/^\s*postfach\b/i.test(line)) return true;
        if (
          /\b(?:gmbh|ag|kg|ohg|ug|mbh|kgaa|se|gbr|e\.?\s*[vk]\.?|inc\.?|ltd\.?|stiftung|klinikum|hospital|stadtwerke|landratsamt)\b/i.test(
            line
          )
        ) {
          return false;
        }
        const hasStreetWord =
          /(?:^|\s|[-/])(?:straße|strasse|str\.?(?=\s|$)|weg|platz|allee|ring|damm|gasse|hof|markt|chaussee|ufer|steig|stiege|bogen|wall|tor|park|campus|zeile|graben|promenade|kai|feld)(?=\s|$|\d)|\S+(?:straße|strasse|str\.?(?=\s|$)|weg|platz|allee|ring|damm|gasse|chaussee|ufer|steig|graben|promenade)(?=\s|$|\d)/i.test(
            line
          );
        const hasPrepStreet =
          /^(?:am|im|an\s+der|auf\s+dem|auf\s+der|in\s+der|vor\s+dem|zu\s+der|zum|zur|unter\s+den|bei\s+der)\s+\S+/i.test(
            line
          );
        const hasHouseNumber = /(?:^\d|\s\d|\d\s*$)/.test(line);
        return (hasStreetWord || hasPrepStreet) && hasHouseNumber;
      };

      const plzLine =
        lines.find((l) => /^(?:(?:D|DE|A|AT|CH)[-\s]?)?\d{4,5}\b/i.test(l)) || "";
      const isDistrictLine = (line, nextLine) => {
        if (!line || !nextLine || !isStreetLine(nextLine)) return false;
        if (/^(?:herr|frau|mr\.?|mrs\.?|ms\.?|dr\.?|prof\.?|c\/o)\b/i.test(line)) return false;
        if (/^(?:ot|ortsteil|stadtteil)\b/i.test(line)) return true;
        return Boolean(plzLine && plzLine.toLowerCase().includes(line.toLowerCase()));
      };

      if (isStreetLine(lines[0])) {
        company = "";
        contact = "";
        address = lines.join(", ");
      } else {
        company = lines[0] || "";
        if (lines.length > 1 && isStreetLine(lines[1])) {
          contact = "";
          address = lines.slice(1).join(", ");
        } else if (lines.length > 2 && isDistrictLine(lines[1], lines[2])) {
          contact = "";
          address = lines.slice(1).join(", ");
        } else if (lines.length > 1) {
          contact = lines[1] || "";
          address = lines.slice(2).join(", ");
        }
      }
    }

    const isSectionHeading = (text) =>
      /^(?:das wichtigste im überblick|informationen zur bewerbung|stellenbeschreibung|aufgaben|ihr profil|wir bieten|über uns|kontakt|sonstige angaben(?:\s+zur\s+bewerbung)?)$/i.test(
        (text || "").trim()
      );

    if (!company || isSectionHeading(company)) {
      company = "";
      const employerSelectors = [
        "#agdarstellung-arbeitgeber",
        "#detail-kopfbereich-arbeitgeber",
        '[id*="kopfbereich-arbeitgeber"]',
        ".arbeitgeber-name",
        '[data-testid*="arbeitgeber"]',
        '[id*="detail-kopfbereich"] h2',
        ".ergebnis-details h2",
      ];
      for (const sel of employerSelectors) {
        const el = document.querySelector(sel);
        if (!el) continue;
        const text = el.textContent.replace(/\s+/g, " ").trim();
        if (text && text.length < 120 && !isSectionHeading(text)) {
          company = text;
          break;
        }
      }
    }

    if (!company || isSectionHeading(company)) {
      const activeCard = document.querySelector(
        '[id^="ergebnisliste-item-"].active, [id^="ergebnisliste-item-"][aria-selected="true"]'
      );
      if (activeCard) {
        const empEl = activeCard.querySelector('[class*="arbeitgeber"], [data-testid*="arbeitgeber"], [class*="employer"]');
        if (empEl) {
          const text = empEl.textContent.replace(/\s+/g, " ").trim();
          if (text && text.length < 120 && !isSectionHeading(text)) company = text;
        }
      }
    }

    if (!contact) {
      const contactBlock =
        document.querySelector(".bewerbung-ansprechpartner") ||
        document.getElementById("detail-bewerbung-ansprechpartner") ||
        document.querySelector('[id*="ansprechpartner"]');
      if (contactBlock) {
        contact = (contactBlock.innerText || contactBlock.textContent || "").trim().replace(/\s+/g, " ");
      }
    }
    if (contact) {
      contact = contact
        .replace(/\s+/g, " ")
        .replace(/\b([A-Za-zÀ-ÿ\-]{2,}\s+[A-Za-zÀ-ÿ\-]{2,})\s+\1\b/gi, "$1")
        .trim();
    }

    if (!phone) {
      const altPhoneEl =
        document.getElementById("detail-bewerbung-telefon-Fax") ||
        document.getElementById("detail-bewerbung-telefon-Mobil") ||
        document.querySelector('[id*="detail-bewerbung-telefon"]');
      if (altPhoneEl) {
        phone = readPhoneFromEl(altPhoneEl);
      }
    }

    if (!email && !websiteHref && !company) {
      return null;
    }

    let jobTitle = "";
    const detailTitleEl =
      document.querySelector("#detail-kopfbereich-titel") ||
      document.querySelector('[id*="detail-kopfbereich"] h1') ||
      document.querySelector('[id*="detail-kopfbereich"] h2');
    if (detailTitleEl) {
      const candidate = detailTitleEl.textContent.trim();
      if (candidate && candidate.toLowerCase() !== company.toLowerCase()) {
        jobTitle = candidate;
      }
    }
    if (!jobTitle) {
      const activeCard = document.querySelector(
        '[id^="ergebnisliste-item-"].active, [id^="ergebnisliste-item-"][aria-selected="true"]'
      );
      if (activeCard) {
        const tEl = activeCard.querySelector('h2, h3, [class*="titel"]');
        const candidate = tEl ? tEl.textContent.trim() : "";
        if (candidate && candidate.toLowerCase() !== company.toLowerCase()) {
          jobTitle = candidate;
        }
      }
    }

    return {
      company: (company || "").replace(/\s+/g, " ").trim() || "Unknown",
      jobTitle: (jobTitle || "").replace(/\s+/g, " ").trim(),
      contact,
      address,
      email,
      phone,
      link: websiteHref,
    };
  }

  getCardElements() {
    const all = Array.from(document.querySelectorAll('[id^="ergebnisliste-item-"]'));
    const topLevel = all.filter((el) => /^ergebnisliste-item-\d+$/.test(el.id));
    if (topLevel.length > 0) return topLevel;
    return all.filter((el) => !el.parentElement?.closest?.('[id^="ergebnisliste-item-"]'));
  }

  async scrape() {
    if (!this.filtersApplied) {
      await this.applyFilter();
      this.filtersApplied = true;
      await this.saveSession({}, false);
    }

    const viewTab = document.getElementById("ansicht-auswahl-tabbar-item-1");
    if (viewTab && viewTab.getAttribute("aria-selected") !== "true" && !viewTab.classList?.contains("active")) {
      console.log("[Arbeitsagentur] Switching to list view...");
      viewTab.click();
      await waitForElement('[id^="ergebnisliste-item-"]', 2500);
      await sleep(120);
    } else if (!document.querySelector('[id^="ergebnisliste-item-"]')) {
      await waitForElement('[id^="ergebnisliste-item-"]', 2500);
    }

    const getContactSignature = () => {
      const mail = document.getElementById("detail-bewerbung-mail")?.textContent?.trim() || "";
      const addr = document.getElementById("detail-bewerbung-adresse")?.textContent?.trim() || "";
      const web =
        document.getElementById("agdarstellung-websitelink")?.getAttribute?.("href") ||
        document.getElementById("agdarstellung-websitelink")?.href ||
        "";
      const hasBtn = document.getElementById("detailansicht-zur-bewerbung") ? "1" : "0";
      return `${mail}|${addr}|${web}|${hasBtn}`;
    };

    const getPanelSignature = () => {
      const title = document.getElementById("detail-kopfbereich-titel")?.textContent?.trim() || "";
      const emp =
        document.getElementById("agdarstellung-arbeitgeber")?.textContent?.trim() ||
        document.querySelector(".arbeitgeber-name")?.textContent?.trim() ||
        "";
      const descHead =
        document.getElementById("detail-beschreibung-text-container")?.textContent?.slice(0, 80)?.trim() || "";
      const refText =
        document.querySelector('[id*="referenz"], [class*="referenznummer"]')?.textContent?.trim() || "";
      return `${title}|${emp}|${descHead}|${refText}|${getContactSignature()}`;
    };

    const hasRenderableDetail = () =>
      Boolean(
        document.getElementById("detailansicht-zur-bewerbung") ||
          document.getElementById("detail-bewerbung-mail") ||
          document.getElementById("detail-bewerbung-adresse") ||
          document.getElementById("agdarstellung-websitelink") ||
          document.getElementById("detail-kopfbereich-titel")?.textContent?.trim() ||
          document.getElementById("detail-beschreibung-text-container")?.textContent?.trim()
      );

    const hasContactEl = () =>
      Boolean(
        document.getElementById("detail-bewerbung-mail") ||
          document.getElementById("detail-bewerbung-adresse") ||
          document.getElementById("detailansicht-zur-bewerbung") ||
          document.getElementById("agdarstellung-websitelink") ||
          hasCaptchaEl()
      );

    const hasCaptchaEl = () =>
      Boolean(
        document.getElementById("captchaForm") ||
          document.querySelector('form[id*="captcha"]') ||
          document.getElementById("kontaktdaten-captcha-input") ||
          document.querySelector('[id*="kontaktdaten-captcha"]')
      );

    const activeDeepLookups = new Set();
    const enqueueDeepLookup = (leadInfo) => {
      const task = (async () => {
        this.sendProgress(`Checking website: ${leadInfo.company || "Company"}...`);
        const email = await this.fallbackDeepEmailLookup(leadInfo.link, "Arbeitsagentur", 3000);
        if (!this.isScraping) return false;
        if (this.isPaused && !(await this.waitIfPaused())) return false;
        if (!email || !this.canContinue()) return false;
        const added = this.addLead({ ...leadInfo, email }, true);
        if (added) {
          console.log(`[Arbeitsagentur] Extracted (${this.portalCount}/${this.targetLimit}):`, {
            ...leadInfo,
            email,
          });
        }
        return added;
      })().finally(() => {
        activeDeepLookups.delete(task);
      });
      activeDeepLookups.add(task);
      return task;
    };

    const flushDeepLookups = async () => {
      if (activeDeepLookups.size > 0) {
        await Promise.allSettled(Array.from(activeDeepLookups));
      }
    };

    let consecutiveNoGrowthLoads = 0;

    while (this.canContinue()) {
      if (!(await this.waitIfPaused())) {
        await flushDeepLookups();
        return;
      }

      const cards = this.getCardElements();
      this.markCandidatesSeen(cards.length, document);

      for (let i = this.currentCardIndex; i < cards.length; i++) {
        if (!this.canContinue()) break;
        if (!(await this.waitIfPaused())) {
          await flushDeepLookups();
          return;
        }

        const card = cards[i];
        const prevSig = getPanelSignature();
        const prevContactSig = getContactSignature();
        this.sendProgress(`Card ${i + 1} · Liste`);
        card.click();

        await waitForElement(() => {
          if (i === 0) {
            return hasRenderableDetail() ? document.body || document.documentElement || card : null;
          }
          if (hasRenderableDetail() && getPanelSignature() !== prevSig) {
            return document.body || document.documentElement || card;
          }
          return null;
        }, 1200);

        if (i > 0 && (!hasContactEl() || (prevContactSig !== "|||0" && getContactSignature() === prevContactSig))) {
          await waitForElement(() => {
            if (hasCaptchaEl()) return document.body || document.documentElement || card;
            if (hasContactEl() && getContactSignature() !== prevContactSig) {
              return document.body || document.documentElement || card;
            }
            return null;
          }, !hasContactEl() ? 450 : 250);
        }

        const rawBewerbungBtn = !document.getElementById("detail-bewerbung-mail")
          ? document.getElementById("detailansicht-zur-bewerbung")
          : null;
        const isExternalApplyLink = Boolean(
          rawBewerbungBtn &&
            rawBewerbungBtn.tagName === "A" &&
            (/^https?:/i.test(rawBewerbungBtn.getAttribute?.("href") || "") ||
              rawBewerbungBtn.getAttribute?.("target") === "_blank")
        );
        const bewerbungBtn = rawBewerbungBtn && !isExternalApplyLink ? rawBewerbungBtn : null;
        if (bewerbungBtn) {
          const preBtnSig = getContactSignature();
          const hasAddrAlready = Boolean(document.getElementById("detail-bewerbung-adresse"));
          bewerbungBtn.click();
          await waitForElement(() => {
            if (hasCaptchaEl()) return document.body || document.documentElement || card;
            if (!document.getElementById("detailansicht-zur-bewerbung")) {
              return document.body || document.documentElement || card;
            }
            if (getContactSignature() !== preBtnSig) {
              return document.body || document.documentElement || card;
            }
            return null;
          }, hasAddrAlready ? 400 : 900);
        }

        if (await this.handleCaptcha()) {
          await sleep(300);
          await waitForElement(
            () =>
              document.getElementById("detail-bewerbung-mail") ||
              document.getElementById("detail-bewerbung-adresse"),
            2500
          );
        }

        const info = this.extractInfo();
        let leadAdded = false;
        if (info) {
          if (!info.email && info.link && this.settings.deepEmailLookup) {
            if (activeDeepLookups.size >= 6) {
              await Promise.race(activeDeepLookups);
            }
            if (this.canContinue()) {
              enqueueDeepLookup(info);
            }
          } else if (info.email) {
            leadAdded = this.addLead(info, true);
            if (leadAdded) {
              console.log(`[Arbeitsagentur] Extracted (${this.portalCount}/${this.targetLimit}):`, info);
            }
          }
        }

        await sleepWithThrottle(20, this.tabId);
        this.currentCardIndex = i + 1;
        this.processedHits = Math.max(this.processedHits, this.currentCardIndex);

        if (leadAdded || (i + 1) % 5 === 0 || i === cards.length - 1) {
          await this.saveSession({}, false);
        }
      }

      await flushDeepLookups();
      if (!this.canContinue()) break;

      const loadMoreBtn = document.getElementById("ergebnisliste-ladeweitere-button");
      const canClickLoadMore =
        loadMoreBtn &&
        !loadMoreBtn.disabled &&
        loadMoreBtn.getAttribute("aria-disabled") !== "true";
      if (canClickLoadMore && this.canContinue()) {
        const prevCount = cards.length;
        if (this.currentCardIndex <= prevCount) {
          this.currentCardIndex = prevCount;
        }

        console.log(`[Arbeitsagentur] Loading more results... (currentCardIndex: ${this.currentCardIndex})`);
        loadMoreBtn.click();
        const newCard = await waitForElement(() => {
          const newCards = this.getCardElements();
          return newCards.length > prevCount ? newCards[prevCount] : null;
        }, 5000);
        if (newCard) {
          consecutiveNoGrowthLoads = 0;
        } else {
          consecutiveNoGrowthLoads++;
          if (consecutiveNoGrowthLoads >= 2) {
            console.log("[Arbeitsagentur] Load more did not add results after 2 attempts. Stopping.");
            break;
          }
        }
        await sleep(150);
      } else {
        console.log("[Arbeitsagentur] No more results available.");
        break;
      }
    }

    await flushDeepLookups();
    await this.finish({ totalChecked: this.currentCardIndex });
  }
}

if (typeof window !== "undefined" && typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id) {
  if (!window._arbeitsagenturScraperInstance) {
    window._arbeitsagenturScraperInstance = new ArbeitsagenturScraper();
    window._arbeitsagenturScraperInstance.init();
  }
}

