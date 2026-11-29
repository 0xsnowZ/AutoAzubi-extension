// ── Pure State Helpers (exported for Node unit tests) ────────────────────────────

const POPUP_STORAGE_KEYS = [
  "notifyCaptcha",
  "notifyFinish",
  "autoExport",
  "deepEmailLookup",
  "scrapedData",
  "isScraping",
  "isPaused",
  "activeTabId",
  "targetLimit",
  "scrapeStartTime",
  "finalElapsed",
  "finalSpeed",
  "lastDisplayCount",
  "activePortal",
];

function isUrlValid(url) {
  if (!url) return false;
  return (
    url.includes("arbeitsagentur.de") ||
    url.includes("ausbildung.de") ||
    url.includes("aubi-plus.de") ||
    url.includes("azubi.de") ||
    (url.includes("google.") && url.includes("map")) ||
    url.includes("dasoertliche.de")
  );
}

function resolveDeepEmailSetting(storedPref, hasPermission) {
  return Boolean(hasPermission && storedPref !== false);
}

function resolveRestoredCount(lastDisplayCount, scrapedData) {
  if (lastDisplayCount !== undefined && lastDisplayCount !== null) {
    return lastDisplayCount;
  }
  return Array.isArray(scrapedData) ? scrapedData.length : 0;
}

function computeProgressPercent(currentCount, rawLimit) {
  const current = parseInt(currentCount, 10) || 0;
  const parsedLimit = parseInt(rawLimit, 10);
  const target = parsedLimit > 0 ? parsedLimit : 1;
  return Math.min(Math.max((current / target) * 100, 0), 100);
}

function clampLimitWithTotal(currentLimitRaw, totalRaw) {
  const current = parseInt(currentLimitRaw, 10) || 50;
  const total = parseInt(totalRaw, 10);
  return total > 0 ? Math.min(current, total) : current;
}

function resolveStartupState(result, currentTab, currentPortalLabel) {
  if (!result || !result.isScraping) {
    return {
      mode: result && result.scrapedData && result.scrapedData.length > 0 ? "finished" : "idle",
    };
  }
  const isDifferentTab = Boolean(
    result.activeTabId &&
      currentTab &&
      currentTab.id &&
      result.activeTabId !== currentTab.id
  );
  const isSamePortal =
    !result.activePortal ||
    !currentPortalLabel ||
    result.activePortal === currentPortalLabel;

  if (isDifferentTab) {
    return {
      mode: "check_other_tab",
      otherTabId: result.activeTabId,
      activePortal: result.activePortal,
    };
  }
  if (isSamePortal) {
    return { mode: "query_active_tab" };
  }
  return {
    mode: "conflict",
    otherTabId: result.activeTabId,
    activePortal: result.activePortal,
  };
}

if (typeof document !== "undefined") {
document.addEventListener("DOMContentLoaded", async () => {
  // ── Aliases for extracted modules ──────────────────────────────────────────
  const i18n = window.AutoAzubiI18n;

  function decodeEntityString(str) {
    if (!str) return "";
    if (typeof window._decodeEntities === "function") return window._decodeEntities(str);
    if (typeof decodeHtmlEntities === "function") return decodeHtmlEntities(str);
    return str;
  }

  // View Elements
  const mainView = document.getElementById("main-view");
  const gmapsView = document.getElementById("gmaps-view");

  // Tabs Elements
  const tabJobs = document.getElementById("tab-jobs");
  const tabGmaps = document.getElementById("tab-gmaps");
  const tabHistory = document.getElementById("tab-history");
  const historyView = document.getElementById("history-view");
  const historyList = document.getElementById("history-list");
  const historyEmpty = document.getElementById("history-empty");
  const clearHistoryBtn = document.getElementById("clear-history-btn");

  function closeAllAutocomplete() {
    const kwDropdown = document.getElementById("gmaps-keyword-dropdown");
    const cityDropdown = document.getElementById("gmaps-city-dropdown");
    if (kwDropdown) kwDropdown.classList.add("hidden");
    if (cityDropdown) cityDropdown.classList.add("hidden");
  }

  // Setup tabs logic
  const allTabs = [tabJobs, tabGmaps, tabHistory].filter(Boolean);
  const allPanels = [mainView, gmapsView, historyView].filter(Boolean);

  function switchTab(activeTab) {
    closeAllAutocomplete();
    allTabs.forEach((t) => {
      const isActive = t === activeTab;
      t.classList.toggle("active", isActive);
      t.setAttribute("aria-selected", String(isActive));
      t.tabIndex = isActive ? 0 : -1;
    });
    allPanels.forEach((p) => p.classList.remove("active-view"));
    const panelId = activeTab.getAttribute("aria-controls");
    const panel = document.getElementById(panelId);
    if (panel) panel.classList.add("active-view");
    if (activeTab === tabHistory && historyView) {
      PopupHistory.render(historyList, historyEmpty, currentLang);
    }
  }

  tabJobs.addEventListener("click", () => switchTab(tabJobs));
  tabGmaps.addEventListener("click", () => switchTab(tabGmaps));
  if (tabHistory) {
    tabHistory.addEventListener("click", () => switchTab(tabHistory));
  }

  // Keyboard arrow navigation for tabs (WAI-ARIA pattern)
  const tabNav = document.querySelector('[role="tablist"]');
  if (tabNav) {
    tabNav.addEventListener("keydown", (e) => {
      const currentIdx = allTabs.indexOf(document.activeElement);
      if (currentIdx === -1) return;
      let nextIdx = -1;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        nextIdx = (currentIdx + 1) % allTabs.length;
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        nextIdx = (currentIdx - 1 + allTabs.length) % allTabs.length;
      } else if (e.key === "Home") {
        nextIdx = 0;
      } else if (e.key === "End") {
        nextIdx = allTabs.length - 1;
      }
      if (nextIdx !== -1) {
        e.preventDefault();
        switchTab(allTabs[nextIdx]);
        allTabs[nextIdx].focus();
      }
    });
  }

  // Scraper UI Elements
  const startBtn = document.getElementById("start-btn");
  const stopBtn = document.getElementById("stop-btn");
  const pauseBtn = document.getElementById("pause-btn");
  const resumeBtn = document.getElementById("resume-btn");

  const resetBtn = document.getElementById("reset-btn");
  const arbeitsagenturBtn = document.getElementById("arbeitsagentur-btn");
  const ausbildungBtn = document.getElementById("ausbildung-btn");
  const aubiplusBtn = document.getElementById("aubiplus-btn");
  const azubiBtn = document.getElementById("azubi-btn");
  const downloadExcelBtn = document.getElementById("download-excel-btn");
  const copyEmailsBtn = document.getElementById("copy-emails-btn");
  const statusText = document.getElementById("status-text");
  const countDisplay = document.getElementById("scraped-count");
  const totalDisplay = document.getElementById("total-found");
  const limitInput = document.getElementById("fetch-limit");
  const progressRing = document.getElementById("progress-ring-fill");
  const progressContainer = document.getElementById("progress-container");
  const activityLog = document.getElementById("activity-log");
  const statusCard = document.getElementById("status-card");
  const pulseDot = document.getElementById("pulse-dot");
  const activeSiteBadge = document.getElementById("active-site-badge");
  const ringIdleState = document.getElementById("ring-idle-state");
  const counterLabel = countDisplay?.parentElement?.querySelector(".counter-label");
  const maxBtn = document.getElementById("limit-max-btn");
  const previewSection = document.getElementById("preview-section");
  let tab = null;
  let uiPrefs = {};
  let activePortalLabel = "";
  let _xlsxLoadPromise = null;
  let _lastPreviewUpdate = 0;
  let _previewThrottleTimer = null;
  let _lastRenderedLength = -1;
  let _lastRenderedFirstEmail = null;
  const PREVIEW_MAX_ROWS = 6;

  // Metrics elements (Group 6)
  const metricsRow = document.getElementById("metrics-row");

  // Preview elements (Group 3)
  const previewCount = document.getElementById("preview-count");
  const previewTbody = document.getElementById("preview-tbody");
  const previewEmpty = document.getElementById("preview-empty");
  const previewTableWrap = document.getElementById("preview-table-wrap");
  const previewFooterNote = document.getElementById("preview-footer-note");

  // Toast container (Group 2)
  const toastContainer = document.getElementById("toast-container");

  // ── Initialize extracted modules ────────────────────────────────────────────
  PopupMetrics.init({
    elapsedTime: document.getElementById("elapsed-time"),
    scrapeSpeed: document.getElementById("scrape-speed"),
    etaTime: document.getElementById("eta-time"),
    limitInput,
    getI18nString: (key) => i18n[currentLang][key],
  });

  function updateProgress() {
    const percent = computeProgressPercent(countDisplay.innerText, limitInput.value);

    if (progressRing) {
      const circumference = 364.42; // 2 * pi * 58
      const offset = circumference - (percent / 100) * circumference;
      progressRing.style.strokeDashoffset = offset;
    }
  }

  // Smooth count-up animation with milestone celebrations
  const _milestones = [10, 25, 50, 100, 200, 500, 1000];
  let _lastMilestoneFired = 0;

  function _fireMilestone(count) {
    // Bounce the counter number
    if (countDisplay) {
      countDisplay.classList.add("milestone-pop");
      setTimeout(() => countDisplay.classList.remove("milestone-pop"), 600);
    }
    // Pulse the progress ring container
    if (progressContainer) {
      progressContainer.classList.add("milestone-ring-pulse");
      setTimeout(() => progressContainer.classList.remove("milestone-ring-pulse"), 800);
    }
  }

  function animateCount(el, to) {
    if (!el) return;
    if (el._countTimer) {
      clearInterval(el._countTimer);
      el._countTimer = null;
    }
    const from = parseInt(el.innerText) || 0;
    if (from === to) return;
    const duration = 400;
    const steps = Math.min(Math.abs(to - from), 20);
    const stepTime = duration / steps;
    let current = from;
    const inc = (to - from) / steps;
    el._countTimer = setInterval(() => {
      current += inc;
      el.innerText = Math.round(current);
      if ((inc > 0 && current >= to) || (inc < 0 && current <= to)) {
        el.innerText = to;
        clearInterval(el._countTimer);
        el._countTimer = null;
        // Check milestone on final value
        if (el === countDisplay && to > from) {
          for (const m of _milestones) {
            if (to >= m && from < m && m > _lastMilestoneFired) {
              _lastMilestoneFired = m;
              _fireMilestone(m);
              break;
            }
          }
        }
      }
    }, stepTime);
  }

  // Detect which portal (if any) the active tab belongs to and highlight it
  function detectActivePortal(url) {
    const map = [
      {
        id: "arbeitsagentur-btn",
        label: "Arbeitsagentur",
        test: (u) => u.includes("arbeitsagentur.de"),
      },
      {
        id: "ausbildung-btn",
        label: "Ausbildung.de",
        test: (u) => u.includes("ausbildung.de"),
      },
      {
        id: "aubiplus-btn",
        label: "Aubi-Plus.de",
        test: (u) => u.includes("aubi-plus.de"),
      },
      {
        id: "azubi-btn",
        label: "Azubi.de",
        test: (u) => u.includes("azubi.de"),
      },
      {
        id: null,
        label: "Google Maps",
        test: (u) =>
          u.includes("google.com/maps") ||
          u.includes("google.de/maps") ||
          u.includes("dasoertliche.de"),
      },
    ];
    let matched = null;
    map.forEach(({ id, label, test }) => {
      const btn = id ? document.getElementById(id) : null;
      if (url && test(url)) {
        if (btn) btn.classList.add("portal-active");
        matched = label;
      } else {
        if (btn) btn.classList.remove("portal-active");
      }
    });
    if (activeSiteBadge) {
      if (matched) {
        activeSiteBadge.innerText = matched;
        activeSiteBadge.classList.remove("hidden");
      } else {
        activeSiteBadge.classList.add("hidden");
      }
    }
    return matched;
  }

  // GMaps UI Elements
  const gmapsKeyword = document.getElementById("gmaps-keyword");
  const gmapsCity = document.getElementById("gmaps-city");
  const gmapsSearchBtn = document.getElementById("gmaps-search-btn");

  const notifyCaptchaCheckbox = document.getElementById("notify-captcha");
  const notifyFinishCheckbox = document.getElementById("notify-finish");
  const autoExportCheckbox = document.getElementById("auto-export");
  const deepEmailLookupCheckbox = document.getElementById("deep-email-lookup");
  const initialBtns = document.getElementById("initial-btns");
  const ongoingBtns = document.getElementById("ongoing-btns");

  function getDefaultBrowserLanguage() {
    try {
      const browserLang = (
        (typeof chrome !== "undefined" && chrome.i18n && typeof chrome.i18n.getUILanguage === "function" && chrome.i18n.getUILanguage()) ||
        navigator.language ||
        navigator.userLanguage ||
        "en"
      ).toLowerCase();

      if (browserLang.startsWith("de")) return "de";
      if (browserLang.startsWith("fr")) return "fr";
      if (browserLang.startsWith("ar")) return "ar";
      if (browserLang.startsWith("en")) return "en";
    } catch (e) {
      console.warn("Failed to detect browser language", e);
    }
    return "en";
  }

  let currentLang = "en";

  function applyLanguage(lang) {
    if (!lang || !i18n[lang]) {
      lang = getDefaultBrowserLanguage();
    }
    currentLang = lang;
    document.body.dir = lang === "ar" ? "rtl" : "ltr";
    document.body.dataset.lang = lang;
    document.documentElement.lang = lang;

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (i18n[lang][key]) {
        el.innerText = i18n[lang][key];
      }
    });

    // Translate placeholders
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      if (i18n[lang][key]) {
        el.placeholder = i18n[lang][key];
      }
    });

    // Translate HTML content (for elements with rich markup like <strong>)
    document.querySelectorAll("[data-i18n-html]").forEach((el) => {
      const key = el.getAttribute("data-i18n-html");
      if (i18n[lang][key]) {
        el.innerHTML = i18n[lang][key];
      }
    });

    const settingsLangDropdown = document.getElementById("settings-lang");
    if (settingsLangDropdown) {
      settingsLangDropdown.value = lang;
    }

    const headerLangSelect = document.getElementById("header-lang-select");
    if (headerLangSelect) {
      headerLangSelect.value = lang;
    }

    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ uiLang: lang });
    }

    const statusClass = statusText.className;
    if (statusClass.includes("status-idle"))
      statusText.innerText = i18n[lang]["statusIdle"];
    else if (statusClass.includes("status-running"))
      statusText.innerText = i18n[lang]["statusRunning"];
    else if (statusClass.includes("status-finished"))
      statusText.innerText = i18n[lang]["statusFinished"];
    else if (statusClass.includes("status-paused")) {
      const isWaitingCaptcha = Object.values(i18n).some(dict => statusText.innerText === dict.waitingCaptcha);
      if (isWaitingCaptcha) {
        statusText.innerText = i18n[lang]["waitingCaptcha"];
      } else {
        statusText.innerText = i18n[lang]["statusPaused"];
      }
    }

    if (historyView && historyView.classList.contains("active-view")) {
      PopupHistory.render(historyList, historyEmpty, lang);
    }
  }

  const headerLangSelect = document.getElementById("header-lang-select");
  if (headerLangSelect) {
    headerLangSelect.addEventListener("change", (e) => applyLanguage(e.target.value));
  }

  const settingsLangDropdown = document.getElementById("settings-lang");
  if (settingsLangDropdown) {
    settingsLangDropdown.addEventListener("change", (e) => applyLanguage(e.target.value));
  }

  // Theme logic
  let currentTheme = "system";
  const themeToggleBtn = document.getElementById("theme-toggle");
  const iconSun = document.getElementById("theme-icon-sun");
  const iconMoon = document.getElementById("theme-icon-moon");

  function applyTheme(theme) {
    currentTheme = theme;
    let effectiveTheme = theme;
    if (theme === "system") {
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      effectiveTheme = prefersDark ? "dark" : "light";
    }

    if (effectiveTheme === "dark") {
      document.body.setAttribute("data-theme", "dark");
      iconMoon.classList.add("hidden");
      iconSun.classList.remove("hidden");
    } else {
      document.body.removeAttribute("data-theme");
      iconSun.classList.add("hidden");
      iconMoon.classList.remove("hidden");
    }

    const settingsThemeDropdown = document.getElementById("settings-theme");
    if (settingsThemeDropdown) {
      settingsThemeDropdown.value = theme;
    }
    chrome.storage.local.set({ uiTheme: theme });
  }

  themeToggleBtn.addEventListener("click", () => {
    let effectiveTheme = currentTheme;
    if (currentTheme === "system") {
      effectiveTheme = document.body.hasAttribute("data-theme") ? "dark" : "light";
    }
    applyTheme(effectiveTheme === "light" ? "dark" : "light");
  });

  const settingsThemeDropdown = document.getElementById("settings-theme");
  if (settingsThemeDropdown) {
    settingsThemeDropdown.addEventListener("change", (e) => applyTheme(e.target.value));
  }

  // 1. Startup loader (runs after all DOM refs and event listeners are bound)
  async function initPopup() {
    [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    activePortalLabel = detectActivePortal(tab ? tab.url : "");

    uiPrefs = await new Promise((resolve) => {
      chrome.storage.local.get(["uiLang", "uiTheme", "portalLimits"], resolve);
    });
    const initialLang = uiPrefs.uiLang || getDefaultBrowserLanguage();
    applyLanguage(initialLang);
    applyTheme(uiPrefs.uiTheme || "system");

    if (activePortalLabel && uiPrefs.portalLimits) {
      const key = activePortalLabel.toLowerCase().replace(/[^a-z]/g, "");
      if (uiPrefs.portalLimits[key]) {
        limitInput.value = uiPrefs.portalLimits[key];
        updateProgress();
      }
    }

    await loadState();
    updatePreviewFromStorage(true);
    PopupOnboarding.checkAndShow();
  }

  function refreshCurrentTabOffers() {
    if (!tab || !tab.id || !isUrlValid(tab.url)) return;
    sendMessageToTab({ action: "getInitialInfo" }, (response) => {
      if (!response) return;
      if (response.total !== undefined && response.total !== null) {
        totalDisplay.innerText = response.total;
        updateProgress();
      }
      if (response.scrapedCount !== undefined) {
        countDisplay.innerText = response.scrapedCount;
        updateProgress();
      }
      if (response.isScraping) {
        updateUI(response.isPaused ? "paused" : "running");
      } else if (response.scrapedCount > 0) {
        updateUI("finished");
      } else {
        updateUI("idle");
      }

      if (
        (response.total === undefined || response.total === null) &&
        !response.isScraping
      ) {
        sendMessageToTab({ action: "countResults" }, (countResponse) => {
          if (countResponse && countResponse.total !== undefined) {
            totalDisplay.innerText = countResponse.total;
            limitInput.value = clampLimitWithTotal(limitInput.value, countResponse.total);
            updateProgress();
          }
        });
      }
    });
  }

  // 2. Main Scraper Logic
  async function loadState() {
    const result = await new Promise((resolve) => {
      chrome.storage.local.get(POPUP_STORAGE_KEYS, resolve);
    });

    // Dismiss skeleton loader after data is ready
    const skeleton = document.getElementById("status-skeleton");
    if (skeleton) {
      skeleton.style.transition = "opacity 0.2s ease";
      skeleton.style.opacity = "0";
      setTimeout(() => skeleton.remove(), 200);
    }

    notifyCaptchaCheckbox.checked = result.notifyCaptcha === true;
    notifyFinishCheckbox.checked = result.notifyFinish !== false;
    if (autoExportCheckbox) {
      autoExportCheckbox.checked = result.autoExport === true;
    }

    if (deepEmailLookupCheckbox) {
      if (typeof chrome !== "undefined" && chrome.permissions && chrome.permissions.contains) {
        const hasPerm = await new Promise((resolve) => {
          chrome.permissions.contains({ origins: ["http://*/*", "https://*/*"] }, resolve);
        });
        const resolvedDeep = resolveDeepEmailSetting(result.deepEmailLookup, hasPerm);
        deepEmailLookupCheckbox.checked = resolvedDeep;
        if (!hasPerm && result.deepEmailLookup) {
          chrome.storage.local.set({ deepEmailLookup: false });
        }
      } else {
        deepEmailLookupCheckbox.checked = result.deepEmailLookup === true;
      }
    }

    if (result.scrapedData) {
      const restoredCount = resolveRestoredCount(result.lastDisplayCount, result.scrapedData);
      countDisplay.innerText = restoredCount;
      downloadExcelBtn.disabled = result.scrapedData.length === 0;
      if (copyEmailsBtn) copyEmailsBtn.disabled = result.scrapedData.length === 0;
      updateProgress();
    }

    if (result.targetLimit && !(activePortalLabel && uiPrefs.portalLimits && uiPrefs.portalLimits[activePortalLabel.toLowerCase().replace(/[^a-z]/g, "")])) {
      limitInput.value = result.targetLimit;
      updateProgress();
    }

    const startup = resolveStartupState(result, tab, activePortalLabel);

    if (startup.mode === "check_other_tab") {
      chrome.tabs.get(startup.otherTabId, (otherTab) => {
        if (chrome.runtime.lastError || !otherTab) {
          chrome.storage.local.set({ isScraping: false, isPaused: false, activeTabId: null });
          updateUI(result.scrapedData && result.scrapedData.length > 0 ? "finished" : "idle");
          refreshCurrentTabOffers();
        } else {
          showConflictBanner(startup.otherTabId, startup.activePortal);
          updateUI("idle");
        }
      });
    } else if (startup.mode === "query_active_tab") {
      sendMessageToTab({ action: "getInitialInfo" }, (response) => {
        if (response && (response.isScraping || response.isPaused)) {
          if (response.total !== undefined && response.total !== null) {
            totalDisplay.innerText = response.total;
          }
          if (response.scrapedCount !== undefined) {
            countDisplay.innerText = response.scrapedCount;
            updateProgress();
          }
          updateUI(response.isPaused ? "paused" : "running");
        } else {
          showResumeBanner(result.scrapedData ? result.scrapedData.length : 0);
          updateUI("idle");
        }
      });
    } else if (startup.mode === "conflict") {
      showConflictBanner(startup.otherTabId, startup.activePortal);
      updateUI("idle");
    } else if (startup.mode === "finished") {
      updateUI("finished");
      PopupMetrics.restoreFinished(metricsRow, result);
      refreshCurrentTabOffers();
    } else {
      updateUI("idle");
      refreshCurrentTabOffers();
    }

    syncSettings();
  }

  function showResumeBanner(leadCount, portalName = "") {
    const existing = document.getElementById("resume-banner");
    if (existing) existing.remove();

    const banner = document.createElement("div");
    banner.id = "resume-banner";
    banner.className = "resume-banner";
    const descText = portalName
      ? `${portalName}: ${i18n[currentLang]["resumeBannerDesc"].replace("{count}", leadCount)}`
      : i18n[currentLang]["resumeBannerDesc"].replace("{count}", leadCount);

    banner.innerHTML = `
      <div class="resume-banner-icon">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <polyline points="12 6 12 12 16 14"></polyline>
        </svg>
      </div>
      <div class="resume-banner-text">
        <strong class="resume-banner-title-el"></strong>
        <span class="resume-banner-desc-el"></span>
      </div>
      <button class="resume-banner-dismiss" id="resume-banner-dismiss" title="Dismiss">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
    `;

    banner.querySelector(".resume-banner-title-el").textContent = i18n[currentLang]["resumeBannerTitle"];
    banner.querySelector(".resume-banner-desc-el").textContent = descText;

    const controls = document.querySelector(".controls");
    if (controls) {
      controls.parentNode.insertBefore(banner, controls);
    }

    document.getElementById("resume-banner-dismiss").addEventListener("click", () => {
      banner.remove();
      if (!portalName || portalName === activePortalLabel) {
        chrome.storage.local.set({ isScraping: false, isPaused: false, activeTabId: null });
      }
    });
  }

  function showConflictBanner(otherTabId, portalName = "") {
    const existing = document.getElementById("conflict-banner");
    if (existing) existing.remove();

    const banner = document.createElement("div");
    banner.id = "conflict-banner";
    banner.className = "resume-banner conflict-banner";
    const portal = portalName || (i18n[currentLang] && i18n[currentLang]["unknownPortal"]) || "another tab";
    const descText = (i18n[currentLang]["conflictBannerDesc"] || "Extraction is active on {portal}. Switch to that tab or stop it to begin here.").replace("{portal}", portal);

    banner.innerHTML = `
      <div class="resume-banner-icon">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
          <line x1="12" y1="9" x2="12" y2="13"></line>
          <line x1="12" y1="17" x2="12.01" y2="17"></line>
        </svg>
      </div>
      <div class="resume-banner-text">
        <strong class="conflict-banner-title-el"></strong>
        <span class="conflict-banner-desc-el"></span>
        <div class="conflict-banner-actions">
          <button type="button" class="conflict-btn-switch" id="conflict-switch-btn">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
            <span class="conflict-switch-label-el"></span>
          </button>
          <button type="button" class="conflict-btn-stop" id="conflict-stop-btn">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect></svg>
            <span class="conflict-stop-label-el"></span>
          </button>
        </div>
      </div>
      <button class="resume-banner-dismiss" id="conflict-banner-dismiss" title="Dismiss">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
    `;

    banner.querySelector(".conflict-banner-title-el").textContent = i18n[currentLang]["conflictBannerTitle"] || "Extraction in Progress";
    banner.querySelector(".conflict-banner-desc-el").textContent = descText;
    banner.querySelector(".conflict-switch-label-el").textContent = i18n[currentLang]["conflictSwitchBtn"] || "Switch to Tab";
    banner.querySelector(".conflict-stop-label-el").textContent = i18n[currentLang]["conflictStopBtn"] || "Stop Session";

    const controls = document.querySelector(".controls");
    if (controls) {
      controls.parentNode.insertBefore(banner, controls);
    }

    document.getElementById("conflict-banner-dismiss")?.addEventListener("click", () => {
      banner.remove();
    });

    document.getElementById("conflict-switch-btn")?.addEventListener("click", () => {
      if (otherTabId && typeof chrome !== "undefined" && chrome.tabs) {
        chrome.tabs.update(otherTabId, { active: true }, () => {
          window.close();
        });
      }
    });

    document.getElementById("conflict-stop-btn")?.addEventListener("click", () => {
      const finishStop = () => {
        chrome.storage.local.set({ isScraping: false, isPaused: false, activeTabId: null }, () => {
          banner.remove();
          updateUI("idle");
          showToast(toastContainer, i18n[currentLang]["toastFinished"] || "Session stopped", "success");
        });
      };

      if (otherTabId && typeof chrome !== "undefined" && chrome.tabs) {
        chrome.tabs.sendMessage(otherTabId, { action: "stop" }, () => {
          finishStop();
        });
      } else {
        finishStop();
      }
    });
  }

  function getSettings() {
    return {
      notifyCaptcha: notifyCaptchaCheckbox.checked,
      notifyFinish: notifyFinishCheckbox.checked,
      autoExport: autoExportCheckbox ? autoExportCheckbox.checked : false,
      deepEmailLookup: deepEmailLookupCheckbox ? deepEmailLookupCheckbox.checked : false,
    };
  }

  /**
   * Helper to safely send messages to the active tab
   * Enhanced with auto-injection and loading state handling
   */
  async function sendMessageToTab(message, callback, retryCount = 0) {
    const [currTab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });

    if (!currTab || !currTab.id || !isUrlValid(currTab.url)) {
      console.warn("Cannot send message: No active compatible tab found.");
      if (callback) callback(null);
      return;
    }

    // Handle loading state
    if (currTab.status === "loading" && retryCount < 3) {
      console.log("Tab is loading, retrying in 1s...");
      if (retryCount === 0 && activityLog) {
        activityLog.innerText = "Connecting to page...";
        activityLog.classList.add("active");
      }
      setTimeout(
        () => sendMessageToTab(message, callback, retryCount + 1),
        1000,
      );
      return;
    }

    chrome.tabs.sendMessage(currTab.id, message, async (response) => {
      if (chrome.runtime.lastError) {
        const errorMsg = chrome.runtime.lastError.message;
        console.warn("Message error:", errorMsg);

        // If content script is missing, try to inject it (only if we haven't retried too many times)
        if (
          retryCount < 3 &&
          (errorMsg.includes("Could not establish connection") ||
            errorMsg.includes("Receiving end does not exist"))
        ) {
          console.log("Content script missing. Attempting manual injection...");
          if (activityLog) {
            activityLog.innerText = "Initializing content script...";
            activityLog.classList.add("active");
          }
          try {
            let scriptToInject = "arbeitsagentur_script.js";
            if (
              currTab.url &&
              ((currTab.url.includes("google.") && currTab.url.includes("map")) ||
                currTab.url.includes("dasoertliche.de"))
            ) {
              scriptToInject = "gmaps_script.js";
            } else if (currTab.url && currTab.url.includes("ausbildung.de")) {
              scriptToInject = "ausbildung_script.js";
            } else if (currTab.url && currTab.url.includes("aubi-plus.de")) {
              scriptToInject = "aubiplus_script.js";
            } else if (currTab.url && currTab.url.includes("azubi.de")) {
              scriptToInject = "azubi_script.js";
            }

            await chrome.scripting.executeScript({
              target: { tabId: currTab.id },
              files: ["utils.js", scriptToInject],
            });
            // Wait a bit for initialization then retry once
            setTimeout(
              () => sendMessageToTab(message, callback, retryCount + 1),
              500,
            );
          } catch (injectError) {
            console.error("Injection failed:", injectError);
            if (callback) callback(null);
          }
        } else {
          if (callback) callback(null);
        }
        return;
      }
      if (callback) callback(response);
    });
  }

  async function syncSettings() {
    sendMessageToTab({ settings: getSettings() });
  }

  function saveSettings() {
    chrome.storage.local.set(getSettings());
    syncSettings();
  }

  notifyCaptchaCheckbox.addEventListener("change", saveSettings);
  notifyFinishCheckbox.addEventListener("change", saveSettings);
  if (autoExportCheckbox) {
    autoExportCheckbox.addEventListener("change", saveSettings);
  }
  if (deepEmailLookupCheckbox) {
    deepEmailLookupCheckbox.addEventListener("change", () => {
      if (deepEmailLookupCheckbox.checked) {
        // Request dynamic host permissions for external website crawling
        if (typeof chrome !== "undefined" && chrome.permissions && chrome.permissions.request) {
          chrome.permissions.request(
            { origins: ["http://*/*", "https://*/*"] },
            (granted) => {
              if (granted) {
                chrome.storage.local.set({ deepEmailLookup: true });
                syncSettings();
                showToast(
                  toastContainer,
                  i18n[currentLang]?.deepEmailPermissionGranted || "Website permissions granted",
                  "success"
                );
              } else {
                deepEmailLookupCheckbox.checked = false;
                chrome.storage.local.set({ deepEmailLookup: false });
                syncSettings();
                showToast(
                  toastContainer,
                  i18n[currentLang]?.deepEmailPermissionDenied || "Permissions required for deep lookup",
                  "warning"
                );
              }
            }
          );
        } else {
          saveSettings();
        }
      } else {
        saveSettings();
      }
    });
  }

  function handleLimitUpdate() {
    const rawVal = parseInt(limitInput.value);
    const newLimit = (isNaN(rawVal) || rawVal < 1) ? 50 : rawVal;

    chrome.storage.local.set({ targetLimit: newLimit });
    updateProgress();

    // Persist per-portal limit
    chrome.storage.local.get(['portalLimits'], (res) => {
      const limits = res.portalLimits || {};
      const key = activePortalLabel ? activePortalLabel.toLowerCase().replace(/[^a-z]/g, '') : 'googlemaps';
      limits[key] = newLimit;
      chrome.storage.local.set({ portalLimits: limits });
    });

    // Instantly notify the active content script about the new limit in real-time
    sendMessageToTab({ action: "updateLimit", limit: newLimit }, () => { });
  }

  limitInput.addEventListener("input", handleLimitUpdate);
  limitInput.addEventListener("change", handleLimitUpdate);

  function setRingMode(mode) {
    // mode: 'idle' | 'active'
    if (ringIdleState) ringIdleState.style.display = mode === "idle" ? "flex" : "none";
    if (countDisplay) countDisplay.style.display = mode === "active" ? "" : "none";
    if (counterLabel) counterLabel.style.display = mode === "active" ? "" : "none";
  }

  // Confetti celebration on completion
  function fireConfetti() {
    const canvas = document.getElementById("confetti-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    canvas.width = 200;
    canvas.height = 200;
    const particles = [];
    const colors = ["#6366f1", "#a78bfa", "#34d399", "#f59e0b", "#ec4899", "#3b82f6"];
    for (let i = 0; i < 40; i++) {
      particles.push({
        x: 100, y: 100,
        vx: (Math.random() - 0.5) * 8,
        vy: (Math.random() - 0.5) * 8 - 2,
        size: Math.random() * 4 + 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1,
        rotation: Math.random() * 360,
        rotSpeed: (Math.random() - 0.5) * 10,
      });
    }
    let frame = 0;
    function draw() {
      ctx.clearRect(0, 0, 200, 200);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.15;
        p.alpha -= 0.015;
        p.rotation += p.rotSpeed;
        if (p.alpha <= 0) continue;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      }
      frame++;
      if (frame < 60) requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, 200, 200);
    }
    requestAnimationFrame(draw);
  }

  function updateUI(status, data) {
    if (status === "running")
      statusText.innerText = i18n[currentLang]["statusRunning"];
    else if (status === "paused")
      statusText.innerText = i18n[currentLang]["statusPaused"];
    else if (status === "finished")
      statusText.innerText = i18n[currentLang]["statusFinished"];
    else if (status === "error")
      statusText.innerText = i18n[currentLang]["toastError"] || "Error";
    else statusText.innerText = i18n[currentLang]["statusIdle"];

    statusText.className = `status-value status-${status}`;

    // Pulse dot: only visible when actively running
    if (pulseDot) {
      pulseDot.classList.toggle("active", status === "running");
      pulseDot.style.background =
        status === "paused" ? "var(--warning)" : "var(--accent-2)";
    }

    // Toggle ring idle ↔ active counter
    const count = parseInt(countDisplay.innerText) || 0;
    if ((status === "idle" || status === "error") && count === 0) {
      setRingMode("idle");
    } else {
      setRingMode("active");
    }

    if (status === "running") {
      initialBtns.classList.add("hidden");
      ongoingBtns.classList.remove("hidden");
      pauseBtn.classList.remove("hidden");
      resumeBtn.classList.add("hidden");

      progressContainer.classList.add("active");
      activityLog.classList.add("active");
      statusCard.classList.add("running");
      if (metricsRow) metricsRow.classList.remove("hidden");
      PopupMetrics.startEtaTimer();
      if (
        Object.values(i18n).some(dict =>
          activityLog.innerText === dict.activityReady ||
          activityLog.innerText === dict.activityDownload ||
          activityLog.innerText.includes(dict.activityStopped?.split(":")[0] || "Stopped early")
        )
      ) {
        activityLog.innerText = i18n[currentLang]["activityExtracting"];
      }
    } else if (status === "paused") {
      initialBtns.classList.add("hidden");
      ongoingBtns.classList.remove("hidden");
      pauseBtn.classList.add("hidden");
      resumeBtn.classList.remove("hidden");

      progressContainer.classList.add("active");
      activityLog.classList.add("active");
      PopupMetrics.stopEtaTimer();
    } else if (status === "idle" || status === "finished" || status === "error") {
      initialBtns.classList.remove("hidden");
      ongoingBtns.classList.add("hidden");
      statusCard.classList.remove("running");
      PopupMetrics.stopEtaTimer();

      if (status === "finished") {
        progressContainer.classList.add("active");
        activityLog.classList.add("active");
        if (metricsRow) metricsRow.classList.remove("hidden");

        if (data && (data.early || data.empty)) {
          activityLog.innerText = i18n[currentLang]["activityStopped"];
        } else {
          activityLog.innerText = i18n[currentLang]["activityDownload"];
        }
        updateProgress(); // Sets real % instead of forcing 100%
      } else if (status === "error") {
        progressContainer.classList.remove("active");
        activityLog.classList.add("active");
        if (metricsRow) metricsRow.classList.add("hidden");
        activityLog.innerText =
          typeof data === "string" && data
            ? data
            : i18n[currentLang]["toastError"] || "Extraction failed";
      } else {
        progressContainer.classList.remove("active");
        activityLog.classList.remove("active");
        if (metricsRow) metricsRow.classList.add("hidden");
        if (progressRing) progressRing.style.strokeDashoffset = 364.42;
        activityLog.innerText = i18n[currentLang]["activityReady"];
        PopupMetrics.resetDisplay();
      }
    }

    // Export button label
    if (downloadExcelBtn) downloadExcelBtn.disabled = count === 0;
    if (copyEmailsBtn) copyEmailsBtn.disabled = count === 0;
  }

  // MAX button — set limit to total available offers
  if (maxBtn) {
    maxBtn.addEventListener("click", () => {
      const totalText = (totalDisplay.innerText || "").replace(/[^0-9]/g, "");
      const total = parseInt(totalText);
      if (total && total > 0) {
        limitInput.value = total;
        limitInput.dispatchEvent(new Event("change"));
        // Brief highlight flash
        maxBtn.style.background = "rgba(99, 102, 241, 0.4)";
        setTimeout(() => { maxBtn.style.background = ""; }, 300);
      }
    });
  }

  startBtn.addEventListener("click", async () => {
    const limit = parseInt(limitInput.value) || 50;
    chrome.storage.local.set({ targetLimit: limit });

    const [currTab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });

    if (!currTab || !currTab.id || !isUrlValid(currTab.url)) {
      showToast(toastContainer, i18n[currentLang]["openPortalFirst"], "warning");
      if (activityLog) {
        activityLog.innerText = i18n[currentLang]["openPortalFirst"];
      }
      const portalGrid = document.querySelector(".portals-grid");
      if (portalGrid) {
        portalGrid.style.transition = "transform 0.15s ease";
        portalGrid.style.transform = "scale(1.02)";
        setTimeout(() => { portalGrid.style.transform = ""; }, 300);
      }
      return;
    }

    // Option 1 Guard: Verify if another tab is already scraping
    const lockState = await new Promise((resolve) => {
      chrome.storage.local.get(["isScraping", "activeTabId", "activePortal"], resolve);
    });

    if (lockState && lockState.isScraping && lockState.activeTabId && lockState.activeTabId !== currTab.id) {
      let isOtherAlive = false;
      try {
        const other = await chrome.tabs.get(lockState.activeTabId);
        if (other) isOtherAlive = true;
      } catch {
        isOtherAlive = false;
      }

      if (isOtherAlive) {
        showConflictBanner(lockState.activeTabId, lockState.activePortal);
        showToast(toastContainer, i18n[currentLang]["conflictBannerTitle"], "warning");
        return;
      } else {
        // Tab was closed, clear stale lock
        await new Promise((resolve) => {
          chrome.storage.local.set({ isScraping: false, isPaused: false, activeTabId: null }, resolve);
        });
      }
    }

    sendMessageToTab(
      { action: "start", limit, tabId: currTab.id, settings: getSettings() },
      (response) => {
        if (response && response.status === "started") {
          updateUI("running");
        } else if (!response) {
          statusText.innerText = i18n[currentLang]["refreshPage"];
          showToast(toastContainer, i18n[currentLang]["refreshPage"], "warning");
        }
      },
    );
  });

  pauseBtn.addEventListener("click", async () => {
    sendMessageToTab({ action: "pause" }, (response) => {
      if (response && response.status === "paused") {
        updateUI("paused");
      }
    });
  });

  resumeBtn.addEventListener("click", async () => {
    sendMessageToTab({ action: "resume" }, (response) => {
      if (response && response.status === "resumed") {
        updateUI("running");
      }
    });
  });

  stopBtn.addEventListener("click", async () => {
    sendMessageToTab({ action: "stop" }, (response) => {
      if (response && response.status === "stopped") {
        updateUI("idle");
      }
    });
  });

  resetBtn.addEventListener("click", async () => {
    const modal = document.getElementById("confirmModal");
    const confirmBtn = document.getElementById("modalConfirm");
    const cancelBtn = document.getElementById("modalCancel");
    const modalTitle = modal.querySelector("h3");
    const modalDesc = modal.querySelector("p");

    if (modalTitle) modalTitle.innerText = i18n[currentLang]["modalTitle"];
    if (modalDesc) modalDesc.innerText = i18n[currentLang]["modalDesc"];

    modal.classList.add("show");

    confirmBtn.onclick = () => {
      modal.classList.remove("show");
      sendMessageToTab({ action: "reset" }, (response) => {
        if (response && response.status === "reset") {
          countDisplay.innerText = "0";
          totalDisplay.innerText = "\u2014";
          downloadExcelBtn.disabled = true;
          if (copyEmailsBtn) copyEmailsBtn.disabled = true;
          updateProgress();
          updateUI("idle");
          chrome.storage.local.set({ lastDisplayCount: 0 });
          chrome.tabs.query({ active: true, currentWindow: true }).then(([currentActiveTab]) => {
            chrome.runtime.sendMessage({ action: "badgeClear", tabId: currentActiveTab?.id });
          });
          showToast(toastContainer, i18n[currentLang]["toastReset"], "info");
          // Auto-recount after reset
          sendMessageToTab({ action: "countResults" }, (countResponse) => {
            if (countResponse && countResponse.total !== undefined) {
              totalDisplay.innerText = countResponse.total;
              updateProgress();
            }
          });
        } else if (!response) {
          updateUI("error", "Error connecting to content script.");
        }
      });
    };

    cancelBtn.onclick = () => {
      modal.classList.remove("show");
    };
  });

  arbeitsagenturBtn.addEventListener("click", () => {
    chrome.tabs.create({
      url: "https://www.arbeitsagentur.de/jobsuche/suche?angebotsart=4&id=17907-44005832-32-S",
    });
  });

  ausbildungBtn.addEventListener("click", () => {
    chrome.tabs.create({ url: "https://www.ausbildung.de/" });
  });

  aubiplusBtn.addEventListener("click", () => {
    chrome.tabs.create({ url: "https://www.aubi-plus.de/" });
  });

  if (azubiBtn) {
    azubiBtn.addEventListener("click", () => {
      chrome.tabs.create({ url: "https://www.azubi.de/ausbildungsplatz" });
    });
  }

  // ── Google Maps Tab (delegated to popup_gmaps.js) ────────────────────────
  PopupGmaps.init({
    keywordInput: gmapsKeyword,
    cityInput: gmapsCity,
    keywordDropdown: document.getElementById("gmaps-keyword-dropdown"),
    cityDropdown: document.getElementById("gmaps-city-dropdown"),
    searchBtn: gmapsSearchBtn,
    toastContainer,
    getI18nString: (key) => i18n[currentLang][key],
    onSearchComplete: () => tabJobs.click(),
  });


  function ensureXlsxLoaded() {
    if (typeof XLSX !== "undefined") return Promise.resolve();
    if (_xlsxLoadPromise) return _xlsxLoadPromise;
    _xlsxLoadPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "xlsx.mini.min.js";
      s.onload = () => resolve();
      s.onerror = (err) => {
        _xlsxLoadPromise = null;
        reject(err);
      };
      document.head.appendChild(s);
    });
    return _xlsxLoadPromise;
  }

  function triggerExport(isAuto = false) {
    const doExport = async (data) => {
      if (data && data.length > 0) {
        try {
          await ensureXlsxLoaded();
          downloadExcel(data);
          const toastKey = isAuto ? "toastAutoExported" : "toastExported";
          showToast(toastContainer, i18n[currentLang][toastKey], "success");
        } catch (err) {
          console.error("Failed to load Excel exporter:", err);
          showToast(toastContainer, i18n[currentLang]["toastError"], "error");
        }
      }
    };
    sendMessageToTab({ action: "getData" }, (response) => {
      if (response && response.data && response.data.length > 0) {
        doExport(response.data);
      } else {
        chrome.storage.local.get(["scrapedData"], (res) => {
          if (res.scrapedData && res.scrapedData.length > 0) {
            doExport(res.scrapedData);
          }
        });
      }
    });
  }

  downloadExcelBtn.addEventListener("click", () => triggerExport(false));

  if (copyEmailsBtn) {
    copyEmailsBtn.addEventListener("click", () => {
      const doCopy = async (data) => {
        if (!data || data.length === 0) {
          showToast(toastContainer, i18n[currentLang]["toastNoEmails"], "warning");
          return;
        }
        const result = await copyEmailsToClipboard(data);
        if (result.success && result.count > 0) {
          const msg = (i18n[currentLang]["toastEmailsCopied"] || "Copied {count} emails to clipboard")
            .replace("{count}", result.count);
          showToast(toastContainer, msg, "success");

          // Button visual feedback
          const copyIcon = copyEmailsBtn.querySelector(".copy-icon");
          const checkIcon = copyEmailsBtn.querySelector(".check-icon");
          copyEmailsBtn.classList.add("copied");
          if (copyIcon) copyIcon.classList.add("hidden");
          if (checkIcon) checkIcon.classList.remove("hidden");

          setTimeout(() => {
            copyEmailsBtn.classList.remove("copied");
            if (copyIcon) copyIcon.classList.remove("hidden");
            if (checkIcon) checkIcon.classList.add("hidden");
          }, 2000);
        } else {
          showToast(toastContainer, i18n[currentLang]["toastNoEmails"], "warning");
        }
      };

      sendMessageToTab({ action: "getData" }, (response) => {
        if (response && response.data && response.data.length > 0) {
          doCopy(response.data);
        } else {
          chrome.storage.local.get(["scrapedData"], (res) => {
            if (res.scrapedData && res.scrapedData.length > 0) {
              doCopy(res.scrapedData);
            } else {
              showToast(toastContainer, i18n[currentLang]["toastNoEmails"], "warning");
            }
          });
        }
      });
    });
  }

  // History clear button — uses modal instead of confirm() (blocked in MV3 popups)
  if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener("click", () => {
      const modal = document.getElementById("confirmModal");
      const confirmBtn = document.getElementById("modalConfirm");
      const cancelBtn = document.getElementById("modalCancel");
      const modalTitle = modal.querySelector("h3");
      const modalDesc = modal.querySelector("p");

      if (modalTitle) modalTitle.innerText = i18n[currentLang]["clearHistoryTitle"];
      if (modalDesc) modalDesc.innerText = i18n[currentLang]["clearHistoryDesc"];

      modal.classList.add("show");

      confirmBtn.onclick = () => {
        modal.classList.remove("show");
        chrome.storage.local.set({
          scrapingHistory: [],
          lifetimeStats: { totalLeads: 0, totalChecked: 0, sessionsCount: 0, portalStats: {} },
        }, () => {
          PopupHistory.render(historyList, historyEmpty, currentLang);
          showToast(toastContainer, i18n[currentLang]["toastReset"], "info");
        });
      };

      cancelBtn.onclick = () => {
        modal.classList.remove("show");
      };
    });
  }

  chrome.runtime.onMessage.addListener((request) => {
    // Option 1 Guard: ignore progress/finished events from background scraping tabs
    if (request.tabId && tab && tab.id && request.tabId !== tab.id) {
      return;
    }
    if (request.action === "progress") {
      if (request.status === "waiting_captcha") {
        updateUI("paused");
        statusText.innerText = i18n[currentLang]["waitingCaptcha"];
        activityLog.innerText = i18n[currentLang]["activityCaptcha"];
        showToast(toastContainer, i18n[currentLang]["toastCaptcha"], "warning");
      } else if (request.status === "throttling") {
        // Rate limiting visualization
        activityLog.classList.add("active", "throttling");
        activityLog.innerText = `⏳ ${i18n[currentLang]["throttling"]}`;
      } else {
        // Normal progress — use portalCount if available for per-portal accuracy
        const displayCount = request.portalCount !== undefined ? request.portalCount : request.count;
        animateCount(countDisplay, displayCount);
        PopupMetrics.updateMetrics(displayCount || 0);
        activityLog.classList.remove("throttling");
        if (request.currentTitle) {
          activityLog.innerText = decodeEntityString(request.currentTitle);
        }
        // Update progress after animation settles
        setTimeout(updateProgress, 420);
        downloadExcelBtn.disabled = false;
        if (copyEmailsBtn) copyEmailsBtn.disabled = false;
        // Update preview table (throttled to at most once per 1s)
        updatePreviewFromStorage();
      }
    } else if (request.action === "finished") {
      const displayCount = request.portalCount !== undefined ? request.portalCount : request.count;
      animateCount(countDisplay, displayCount);
      activityLog.classList.remove("throttling");
      // Fire confetti only on live completion (not on popup reopen/restore)
      if (!(request.early || request.empty)) {
        fireConfetti();
      }
      setTimeout(() => {
        updateUI("finished", request);
      }, 420);
      downloadExcelBtn.disabled = false;
      if (copyEmailsBtn) copyEmailsBtn.disabled = false;
      const count = displayCount || 0;
      // Persist the display count so it's correct when popup reopens
      chrome.storage.local.set({ lastDisplayCount: count });
      PopupMetrics.saveFinalMetrics(count);
      showToast(
        toastContainer,
        `${i18n[currentLang]["toastFinished"]} — ${count} leads`,
        "success",
      );
      if (historyView && historyView.classList.contains("active-view")) {
        PopupHistory.render(historyList, historyEmpty, currentLang);
      }
      updatePreviewFromStorage(true);

      // Auto-export on finish if enabled
      if (autoExportCheckbox && autoExportCheckbox.checked && count > 0) {
        if (request.autoExported) {
          showToast(toastContainer, i18n[currentLang]["toastAutoExported"], "success");
        } else {
          triggerExport(true);
        }
      }
    } else if (request.action === "stopped") {
      updateUI("idle");
    } else if (request.action === "error") {
      updateUI("error", request.message || "Scraping stopped unexpectedly.");
      showToast(toastContainer, i18n[currentLang]["toastError"], "error");
    }
  });

  // ─── Data Preview (Group 3) ─────────────────────────────────────────────────
  if (previewSection) {
    previewSection.addEventListener("toggle", () => {
      if (previewSection.open) {
        updatePreviewFromStorage(true);
      }
    });
  }

  function updatePreviewFromStorage(force = false) {
    const now = Date.now();
    if (!force && now - _lastPreviewUpdate < 1000) {
      if (!_previewThrottleTimer) {
        _previewThrottleTimer = setTimeout(() => {
          _previewThrottleTimer = null;
          updatePreviewFromStorage(false);
        }, 1000 - (now - _lastPreviewUpdate));
      }
      return;
    }
    _lastPreviewUpdate = now;
    if (_previewThrottleTimer) {
      clearTimeout(_previewThrottleTimer);
      _previewThrottleTimer = null;
    }

    sendMessageToTab({ action: "getData" }, (response) => {
      if (response && response.data) {
        renderPreviewTable(response.data);
      } else {
        chrome.storage.local.get(["scrapedData"], (res) => {
          if (res.scrapedData) renderPreviewTable(res.scrapedData);
        });
      }
    });
  }

  function renderPreviewTable(data) {
    if (!previewTbody || !previewCount || !previewEmpty || !previewTableWrap)
      return;
    previewCount.textContent = data.length;
    if (data.length === 0) {
      _lastRenderedLength = 0;
      _lastRenderedFirstEmail = null;
      previewEmpty.classList.remove("hidden");
      previewTableWrap.classList.add("hidden");
      previewTbody.innerHTML = "";
      if (previewFooterNote) previewFooterNote.classList.add("hidden");
      return;
    }
    previewEmpty.classList.add("hidden");
    previewTableWrap.classList.remove("hidden");

    // Avoid DOM recreation if the details section is collapsed
    if (previewSection && !previewSection.open) {
      return;
    }

    const firstEmail = data.length > 0 ? data[data.length - 1].email : null;
    if (data.length === _lastRenderedLength && firstEmail === _lastRenderedFirstEmail) {
      return; // DOM rows are already identical
    }
    _lastRenderedLength = data.length;
    _lastRenderedFirstEmail = firstEmail;

    // Show last PREVIEW_MAX_ROWS entries, most recent first
    const recent = data.slice(-PREVIEW_MAX_ROWS).reverse();
    const fragment = document.createDocumentFragment();
    recent.forEach((row, i) => {
      const tr = document.createElement("tr");
      const tdNum = document.createElement("td");
      tdNum.textContent = data.length - i;
      const tdCompany = document.createElement("td");
      tdCompany.textContent = truncate(row.company || "\u2014", 22);
      tdCompany.title = row.company || "";
      const tdEmail = document.createElement("td");
      tdEmail.textContent = truncate(row.email || "\u2014", 24);
      tdEmail.title = row.email || "";
      tr.append(tdNum, tdCompany, tdEmail);
      fragment.appendChild(tr);
    });
    previewTbody.replaceChildren(fragment);

    if (previewFooterNote) {
      if (data.length > PREVIEW_MAX_ROWS) {
        const tpl = (i18n[currentLang] && i18n[currentLang].previewFooterHint) ||
          "Showing recent {count} of {total} leads • Full dataset in Excel";
        previewFooterNote.textContent = tpl
          .replace("{count}", String(PREVIEW_MAX_ROWS))
          .replace("{total}", String(data.length));
        previewFooterNote.classList.remove("hidden");
      } else {
        previewFooterNote.classList.add("hidden");
      }
    }
  }

  function truncate(str, max) {
    return str.length > max ? str.slice(0, max - 1) + "\u2026" : str;
  }

  // Run async initialization after all DOM references and listeners are wired
  await initPopup();
});
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    POPUP_STORAGE_KEYS,
    isUrlValid,
    resolveDeepEmailSetting,
    resolveRestoredCount,
    computeProgressPercent,
    clampLimitWithTotal,
    resolveStartupState,
  };
}
