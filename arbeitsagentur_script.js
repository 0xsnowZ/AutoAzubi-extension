var ArbeitsagenturScraper = (typeof window !== "undefined" && window.ArbeitsagenturScraper) || class ArbeitsagenturScraper extends (typeof BaseScraper !== "undefined" ? BaseScraper : (typeof window !== "undefined" && window.BaseScraper)) {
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

  /**
   * Restore portal session state on page reload / resume.
   */
  async onSessionRecovered(session) {
    this.filtersApplied = session.filtersApplied || false;
    this.currentCardIndex = session.currentCardIndex || 0;

    const waitingForCaptcha = await StorageHelper.get(
      "waitingForCaptcha",
      false
    );
    if (waitingForCaptcha) {
      console.log(
        "[Arbeitsagentur] Was waiting for captcha — auto-pausing to avoid loop."
      );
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

  /**
   * Save session snapshot including current card index and filter state.
   */
  async saveSession(extra = {}) {
    return super.saveSession({
      filtersApplied: this.filtersApplied,
      currentCardIndex: this.currentCardIndex,
      ...extra,
    });
  }

  /**
   * Reset scraper and session.
   */
  reset() {
    this.filtersApplied = false;
    this.currentCardIndex = 0;
    StorageHelper.set("waitingForCaptcha", false);
    super.reset();
  }

  /**
   * Stop scraper.
   */
  stop() {
    StorageHelper.set("waitingForCaptcha", false);
    super.stop();
  }

  /**
   * Count total available results on current page.
   */
  async countResults() {
    console.log("[Arbeitsagentur] Applying filters before counting...");
    await this.applyFilter();
    this.filtersApplied = true;
    await sleep(800);
    await this.saveSession();

    const total = document.getElementById("suchergebnis-h1-anzeige");
    const totalText = total ? total.innerText.replace(/[^0-9]/g, "") : "0";
    return parseInt(totalText, 10) || 0;
  }

  /**
   * Filter out external job offers.
   */
  async applyFilter() {
    console.log("[Arbeitsagentur] Checking filter state...");
    const filterToggle = document.getElementById("filter-toggle");
    if (filterToggle) {
      if (filterToggle.getAttribute("aria-expanded") !== "true") {
        filterToggle.click();
        await sleep(400);
      }

      const extFilter = document.querySelector(
        'input[type="checkbox"][id*="externe"]'
      );
      if (extFilter && !extFilter.checked) {
        console.log("[Arbeitsagentur] Enabling 'no external offers' filter...");
        extFilter.click();
        await sleep(500);
      }

      const applyBtn = document.getElementById(
        "footer-button-modales-slide-in-filter"
      );
      if (applyBtn) {
        console.log("[Arbeitsagentur] Clicking apply filters button...");
        applyBtn.click();
        await sleep(800);
      }
    }
  }

  /**
   * Captcha detection and user notification dialog.
   */
  async handleCaptcha() {
    let captchaForm =
      document.getElementById("captchaForm") ||
      document.querySelector('form[id*="captcha"]') ||
      document.getElementById("kontaktdaten-captcha-input") ||
      document.querySelector('[id*="kontaktdaten-captcha"]');

    if (captchaForm) {
      console.log("[Arbeitsagentur] Captcha detected!");

      // Scroll to captcha so user can solve it immediately
      captchaForm.scrollIntoView({ behavior: "smooth", block: "center" });

      await this.saveSession();
      await StorageHelper.set("waitingForCaptcha", true);
      safeSendMessage({ action: "progress", status: "waiting_captcha" });

      // Repeating sound alert every 4 seconds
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

      notice.innerHTML = `
        <div style="display:flex;align-items:center;gap:14px;padding:20px 20px 0;">
          <div style="width:44px;height:44px;border-radius:50%;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.25);display:flex;align-items:center;justify-content:center;color:#f59e0b;">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
            </svg>
          </div>
          <h3 style="margin:0;font-size:16px;font-weight:700;color:#f8fafc;">Captcha Detected</h3>
        </div>
        <div style="padding:10px 20px 20px 78px;">
          <p style="margin:0;font-size:13px;color:#94a3b8;line-height:1.5;">A captcha has appeared. Please solve it manually to continue scraping.</p>
          <div style="display:inline-flex;align-items:center;gap:6px;margin-top:12px;padding:5px 10px;background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.15);border-radius:6px;font-size:11px;font-weight:600;color:#f59e0b;text-transform:uppercase;">
            Waiting for solve
          </div>
        </div>
      `;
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

  /**
   * Extract business and contact info from detail panel.
   */
  extractInfo() {
    const addressParent = document.getElementById("detail-bewerbung-adresse");
    const mailElement = document.getElementById("detail-bewerbung-mail");
    const phoneElement =
      document.getElementById("detail-bewerbung-telefon-Telefon") ||
      document.getElementById("detail-bewerbung-telefon") ||
      document.querySelector('[id*="detail-bewerbung-telefon"]');
    const descContainer = document.getElementById(
      "detail-beschreibung-text-container"
    );

    const websiteEl =
      document.querySelector("#agdarstellung-websitelink") ||
      document.querySelector('[id*="websitelink"]') ||
      document.querySelector('.detail-bewerbung a[href^="http"]');

    if (!mailElement && !descContainer && !websiteEl) {
      return null;
    }

    let company = "";
    let contact = "";
    let address = "";
    let phone = "";

    // Email extraction: mailto href -> innerText -> description fallback
    let email = "";
    if (mailElement) {
      const href = mailElement.getAttribute("href") || "";
      const mailtoMatch = href.match(/^mailto:([^?\s]+)/i);
      if (mailtoMatch) {
        email = mailtoMatch[1].trim();
      }
      if (!email) {
        email = mailElement.innerText.trim();
      }
    }
    if (!email && descContainer) {
      email = extractEmailFromHtml(descContainer.innerHTML);
    }

    if (
      email &&
      !/^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9]+(?:[.\-][a-zA-Z0-9]+)*\.[a-zA-Z]{2,}$/.test(email)
    ) {
      email = "";
    }

    if (phoneElement) {
      const href = (phoneElement.getAttribute && phoneElement.getAttribute("href")) || "";
      phone = href.startsWith("tel:")
        ? href.replace("tel:", "").trim()
        : (phoneElement.innerText || phoneElement.textContent || "").trim();
    }

    if (addressParent) {
      const html = addressParent.innerHTML || addressParent.textContent || "";
      const lines = html
        .split(/<br\s*\/?>/i)
        .map((l) =>
          l
            .trim()
            .replace(/<.*?>/g, "")
            .replace(/&amp;/g, "&")
            .replace(/&nbsp;/g, " ")
            .trim()
        )
        .filter(Boolean);

      const isStreetLine = (line) => {
        if (!line) return false;
        const hasStreetWord =
          /(?:str|stra|straße|weg|platz|allee|ring|damm|gasse|hof|markt|chaussee|ufer)/i.test(
            line
          );
        const hasHouseNumber = /(?:^\d|\s\d|\d\s*$)/.test(line);
        return hasStreetWord && hasHouseNumber;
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
        } else if (lines.length > 1) {
          contact = lines[1] || "";
          address = lines.slice(2).join(", ");
        }
      }
    }

    if (!company) {
      const employerHeader =
        document.querySelector("#agdarstellung-arbeitgeber") ||
        document.querySelector(".arbeitgeber-name") ||
        document.querySelector("#detail-kopfbereich-titel") ||
        document.querySelector('[id*="detail-kopfbereich"] h2') ||
        document.querySelector('[id*="detail"] [class*="titel"]') ||
        document.querySelector('[class*="detail"] h2') ||
        document.querySelector(".ergebnis-details h2");
      if (employerHeader) {
        const text = employerHeader.textContent.trim();
        if (text && text.length < 120) company = text;
      }
    }

    if (!company) {
      const activeCard = document.querySelector(
        '[id^="ergebnisliste-item-"].active, [id^="ergebnisliste-item-"][aria-selected="true"]'
      );
      if (activeCard) {
        const titleEl = activeCard.querySelector('h2, h3, [class*="titel"]');
        if (titleEl) {
          const text = titleEl.textContent.trim();
          if (text && text.length < 120) company = text;
        }
      }
    }

    if (!contact) {
      const contactBlock =
        document.querySelector(".bewerbung-ansprechpartner") ||
        document.getElementById("detail-bewerbung-ansprechpartner") ||
        document.querySelector('[id*="ansprechpartner"]');
      if (contactBlock) {
        contact = (contactBlock.innerText || contactBlock.textContent || "")
          .trim()
          .replace(/\s+/g, " ");
      }
    }

    if (!phone) {
      const altPhoneEl =
        document.getElementById("detail-bewerbung-telefon-Fax") ||
        document.getElementById("detail-bewerbung-telefon-Mobil") ||
        document.querySelector('[id*="detail-bewerbung-telefon"]');
      if (altPhoneEl) {
        const href = altPhoneEl.getAttribute("href") || "";
        phone = href.startsWith("tel:")
          ? href.replace("tel:", "").trim()
          : altPhoneEl.innerText.trim();
      }
    }

    const linkElement = websiteEl;

    if (!email && !linkElement && !company) {
      return null;
    }

    return {
      company: company || "Unknown",
      contact,
      address,
      email,
      phone,
      link: linkElement ? linkElement.href : "",
    };
  }

  /**
   * Core scraping loop implementation.
   */
  async scrape() {
    if (!this.filtersApplied) {
      await this.applyFilter();
      this.filtersApplied = true;
      await this.saveSession();
    }

    const viewTab = document.getElementById("ansicht-auswahl-tabbar-item-1");
    if (viewTab) {
      console.log("[Arbeitsagentur] Switching to list view...");
      viewTab.click();
      await sleep(800);
    }

    while (this.canContinue()) {
      if (!(await this.waitIfPaused())) return;

      const cards = document.querySelectorAll('[id^="ergebnisliste-item-"]');

      for (let i = this.currentCardIndex; i < cards.length; i++) {
        if (!this.canContinue()) break;
        if (!(await this.waitIfPaused())) return;

        const card = cards[i];
        card.click();

        await waitForElement(
          () =>
            document.getElementById("detailansicht-zur-bewerbung") ||
            document.getElementById("detail-bewerbung-mail"),
          2000
        );

        const bewerbungBtn = document.getElementById(
          "detailansicht-zur-bewerbung"
        );
        if (bewerbungBtn) {
          bewerbungBtn.click();
          await waitForElement(
            () =>
              document.getElementById("captchaForm") ||
              document.querySelector('form[id*="captcha"]') ||
              document.getElementById("kontaktdaten-captcha-input") ||
              document.querySelector('[id*="kontaktdaten-captcha"]') ||
              document.getElementById("detail-bewerbung-mail") ||
              document.getElementById("detail-bewerbung-adresse"),
            4000
          );
        }

        if (await this.handleCaptcha()) {
          await sleep(500);
        }

        await waitForElement(
          () =>
            document.getElementById("detail-bewerbung-mail") ||
            document.getElementById("detail-bewerbung-adresse"),
          4000
        );

        const info = this.extractInfo();
        let leadAdded = false;
        if (info) {
          // Deep Email Lookup fallback if no direct email was in the job listing
          if (!info.email && info.link && this.settings.deepEmailLookup) {
            this.sendProgress(`Checking website: ${info.company || "Company"}...`);
            info.email = await this.fallbackDeepEmailLookup(info.link, "Arbeitsagentur");
          }

          if (info.email) {
            leadAdded = this.addLead(info, true);
            if (leadAdded) {
              console.log(
                `[Arbeitsagentur] Extracted (${this.portalCount}/${this.targetLimit}):`,
                info
              );
            }
          }
        }

        await sleepWithThrottle(150);
        this.currentCardIndex = i + 1;

        // Batch session persistence: save immediately if lead was added,
        // periodically every 5 cards, or at the end of the current batch
        if (leadAdded || (i + 1) % 5 === 0 || i === cards.length - 1) {
          await this.saveSession();
        }
      }

      if (!this.canContinue()) break;

      const loadMoreBtn = document.getElementById(
        "ergebnisliste-ladeweitere-button"
      );
      if (loadMoreBtn && this.canContinue()) {
        const prevCount = cards.length;
        if (this.currentCardIndex <= prevCount) {
          this.currentCardIndex = prevCount;
        }

        console.log(
          `[Arbeitsagentur] Loading more results... (currentCardIndex: ${this.currentCardIndex})`
        );
        loadMoreBtn.click();
        await waitForElement(
          () => {
            const newCards = document.querySelectorAll(
              '[id^="ergebnisliste-item-"]'
            );
            return newCards.length > prevCount ? newCards[prevCount] : null;
          },
          5000
        );
        await sleep(300);
      } else if (!loadMoreBtn) {
        console.log("[Arbeitsagentur] No more results available.");
        break;
      }
    }

    this.finish({ totalChecked: this.currentCardIndex });
  }
}

if (typeof window !== "undefined") {
  window.ArbeitsagenturScraper = ArbeitsagenturScraper;
}

// ─── Initialize Scraper ──────────────────────────────────────────────────────────
if (typeof window !== "undefined" && typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id) {
  if (!window._arbeitsagenturScraperInstance) {
    window._arbeitsagenturScraperInstance = new ArbeitsagenturScraper();
    window._arbeitsagenturScraperInstance.init();
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { ArbeitsagenturScraper };
}
