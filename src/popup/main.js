import { AutoAzubiI18n } from "./i18n.js";
import { _decodeEntities, copyEmailsToClipboard, downloadExcel } from "./export.js";
import { showToast } from "./toast.js";
import { PopupHistory } from "./history.js";
import { PopupMetrics } from "./metrics.js";
import { PopupGmaps } from "./gmaps.js";
import { PopupOnboarding } from "./onboarding.js";
import { showConflictBanner, showResumeBanner } from "./banners.js";
import { createPreviewController, filterPreviewLeads, leadIdentityKey } from "./preview.js";
import {
  POPUP_STORAGE_KEYS,
  PORTAL_SESSION_KEYS,
  clampLimitWithTotal,
  computeProgressPercent,
  detectPortalFromUrl,
  isUrlValid,
  resolveDeepEmailSetting,
  resolveRestoredCount,
  resolveStartupState,
} from "./state.js";

export async function bindPopup() {
  const i18n = AutoAzubiI18n;

  // View & tab elements
  const mainView = document.getElementById("main-view");
  const gmapsView = document.getElementById("gmaps-view");
  const tabJobs = document.getElementById("tab-jobs");
  const tabGmaps = document.getElementById("tab-gmaps");
  const tabHistory = document.getElementById("tab-history");
  const historyView = document.getElementById("history-view");
  const historyList = document.getElementById("history-list");
  const historyEmpty = document.getElementById("history-empty");
  const clearHistoryBtn = document.getElementById("clear-history-btn");
  const tabNav = document.querySelector('[role="tablist"]');

  // Scraper UI elements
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
  const metricsRow = document.getElementById("metrics-row");
  const toastContainer = document.getElementById("toast-container");

  // GMaps & settings elements
  const gmapsKeyword = document.getElementById("gmaps-keyword");
  const gmapsCity = document.getElementById("gmaps-city");
  const gmapsSearchBtn = document.getElementById("gmaps-search-btn");
  const gmapsLimitInput = document.getElementById("gmaps-limit-input");
  const replayOnboardingBtn = document.getElementById("replay-onboarding-btn");
  const notifyCaptchaCheckbox = document.getElementById("notify-captcha");
  const notifyFinishCheckbox = document.getElementById("notify-finish");
  const autoExportCheckbox = document.getElementById("auto-export");
  const deepEmailLookupCheckbox = document.getElementById("deep-email-lookup");
  const gmapsDeepLookupCheckbox = document.getElementById("gmaps-deep-lookup");
  const initialBtns = document.getElementById("initial-btns");
  const ongoingBtns = document.getElementById("ongoing-btns");
  const headerLangSelect = document.getElementById("header-lang-select");
  const settingsLangDropdown = document.getElementById("settings-lang");
  const themeToggleBtn = document.getElementById("theme-toggle");
  const iconSun = document.getElementById("theme-icon-sun");
  const iconMoon = document.getElementById("theme-icon-moon");
  const settingsThemeDropdown = document.getElementById("settings-theme");

  // Mutable state
  let tab = null;
  let uiPrefs = {};
  let activePortalLabel = "";
  let currentLang = "en";
  let currentTheme = "system";
  let lastMilestoneFired = 0;
  let xlsxLoadPromise = null;
  let lastFilteredCount = 0;
  let refreshPreviewOnLang = null;

  function updateExportButtonCounts(scopedCount = lastFilteredCount) {
    const dict = i18n[currentLang] || i18n.en || {};
    const countSuffix = scopedCount > 0 ? ` (${scopedCount})` : "";
    const excelLabelEl = downloadExcelBtn?.querySelector?.("[data-i18n='exportExcelBtn']");
    if (excelLabelEl) {
      excelLabelEl.innerText = `${dict.exportExcelBtn || "Excel"}${countSuffix}`;
    }
    const copyLabelEl = copyEmailsBtn?.querySelector?.("[data-i18n='copyEmailsBtn']");
    if (copyLabelEl) {
      copyLabelEl.innerText = `${dict.copyEmailsBtn || "Copy Emails"}${countSuffix}`;
    }
  }

  function openConfirmModal({ title, desc, onConfirm }) {
    const modal = document.getElementById("confirmModal");
    if (!modal) {
      if (onConfirm) onConfirm();
      return;
    }
    const confirmBtn = document.getElementById("modalConfirm");
    const cancelBtn = document.getElementById("modalCancel");
    const modalTitle = modal.querySelector("h3");
    const modalDesc = modal.querySelector("p");
    const previouslyFocused = document.activeElement;

    if (modalTitle && title) modalTitle.innerText = title;
    if (modalDesc && desc) modalDesc.innerText = desc;

    const closeModal = () => {
      modal.classList.remove("show");
      modal.setAttribute("aria-hidden", "true");
      document.removeEventListener("keydown", handleEsc);
      modal.removeEventListener("click", handleBackdrop);
      if (previouslyFocused && typeof previouslyFocused.focus === "function") {
        previouslyFocused.focus();
      }
    };

    const handleEsc = (e) => {
      if (e && e.key === "Escape") {
        e.preventDefault();
        closeModal();
      }
    };

    const handleBackdrop = (e) => {
      if (e && e.target === modal) {
        closeModal();
      }
    };

    modal.classList.add("show");
    modal.setAttribute("aria-hidden", "false");
    document.addEventListener("keydown", handleEsc);
    modal.addEventListener("click", handleBackdrop);
    if (cancelBtn && typeof cancelBtn.focus === "function") {
      cancelBtn.focus();
    }

    if (confirmBtn) {
      confirmBtn.onclick = () => {
        closeModal();
        if (onConfirm) onConfirm();
      };
    }
    if (cancelBtn) {
      cancelBtn.onclick = closeModal;
    }
  }

  const milestones = [10, 25, 50, 100, 200, 500, 1000];

  function closeAllAutocomplete() {
    const kwDropdown = document.getElementById("gmaps-keyword-dropdown");
    const cityDropdown = document.getElementById("gmaps-city-dropdown");
    if (kwDropdown) kwDropdown.classList.add("hidden");
    if (cityDropdown) cityDropdown.classList.add("hidden");
  }

  const allTabs = [tabJobs, tabGmaps, tabHistory].filter(Boolean);
  const allPanels = [mainView, gmapsView, historyView].filter(Boolean);

  function renderHistoryView() {
    PopupHistory.render(historyList, historyEmpty, currentLang, {
      onExportExcel: (dataset) => triggerExport(false, dataset),
    });
  }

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
      renderHistoryView();
    }
  }

  function updateProgress(overrideCount = null) {
    const rawCount =
      overrideCount !== null && overrideCount !== undefined ? overrideCount : countDisplay.innerText;
    const percent = computeProgressPercent(rawCount, limitInput.value);
    if (progressRing) {
      const circumference = 364.42;
      const offset = circumference - (percent / 100) * circumference;
      progressRing.style.strokeDashoffset = offset;
    }
  }

  function fireMilestone() {
    if (countDisplay) {
      countDisplay.classList.add("milestone-pop");
      setTimeout(() => countDisplay.classList.remove("milestone-pop"), 600);
    }
    if (progressContainer) {
      progressContainer.classList.add("milestone-ring-pulse");
      setTimeout(() => progressContainer.classList.remove("milestone-ring-pulse"), 800);
    }
  }

  function animateCount(el, to) {
    if (!el) return;
    if (el._countTimer && el._targetCount === to) return;
    if (el._countTimer) {
      clearInterval(el._countTimer);
      el._countTimer = null;
    }
    el._targetCount = to;
    const from = parseInt(el.innerText) || 0;
    if (from === to) {
      el._targetCount = null;
      return;
    }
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
        el._targetCount = null;
        if (el === countDisplay && to > from) {
          for (const m of milestones) {
            if (to >= m && from < m && m > lastMilestoneFired) {
              lastMilestoneFired = m;
              fireMilestone();
              break;
            }
          }
        }
      }
    }, stepTime);
  }

  function detectActivePortal(url) {
    const portalIds = ["arbeitsagentur-btn", "ausbildung-btn", "aubiplus-btn", "azubi-btn"];
    const portal = detectPortalFromUrl(url);
    const matched = portal ? portal.label : null;
    portalIds.forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) btn.classList.toggle("portal-active", Boolean(portal && portal.id === id));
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

  function getDefaultBrowserLanguage() {
    try {
      const browserLang = (
        (typeof chrome !== "undefined" &&
          chrome.i18n &&
          typeof chrome.i18n.getUILanguage === "function" &&
          chrome.i18n.getUILanguage()) ||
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

  function renderInlineBoldText(el, text) {
    const parts = String(text || "").split(/(<strong>[\s\S]*?<\/strong>)/gi);
    const nodes = [];
    for (const part of parts) {
      if (!part) continue;
      const boldMatch = part.match(/^<strong>([\s\S]*?)<\/strong>$/i);
      if (boldMatch) {
        const strong = document.createElement("strong");
        strong.textContent = boldMatch[1];
        nodes.push(strong);
      } else {
        nodes.push(document.createTextNode(part));
      }
    }
    if (typeof el.replaceChildren === "function") {
      el.replaceChildren(...nodes);
    } else {
      el.textContent = nodes.map((n) => n.textContent).join("");
    }
  }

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

    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      if (i18n[lang][key]) {
        el.placeholder = i18n[lang][key];
      }
    });

    document.querySelectorAll("[data-i18n-html]").forEach((el) => {
      const key = el.getAttribute("data-i18n-html");
      if (i18n[lang][key]) {
        renderInlineBoldText(el, i18n[lang][key]);
      }
    });

    document.querySelectorAll("[data-i18n-title]").forEach((el) => {
      const key = el.getAttribute("data-i18n-title");
      if (i18n[lang][key]) {
        el.title = i18n[lang][key];
        if (el.hasAttribute("aria-label")) {
          el.setAttribute("aria-label", i18n[lang][key]);
        }
      }
    });

    updateExportButtonCounts(lastFilteredCount);
    if (refreshPreviewOnLang) refreshPreviewOnLang();

    if (settingsLangDropdown) settingsLangDropdown.value = lang;
    if (headerLangSelect) headerLangSelect.value = lang;

    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ uiLang: lang });
    }

    const statusClass = statusText.className;
    if (statusClass.includes("status-idle")) statusText.innerText = i18n[lang]["statusIdle"];
    else if (statusClass.includes("status-running")) statusText.innerText = i18n[lang]["statusRunning"];
    else if (statusClass.includes("status-finished")) statusText.innerText = i18n[lang]["statusFinished"];
    else if (statusClass.includes("status-warning")) statusText.innerText = i18n[lang]["selectorDriftStatus"];
    else if (statusClass.includes("status-paused")) {
      const isWaitingCaptcha = Object.values(i18n).some((dict) => statusText.innerText === dict.waitingCaptcha);
      statusText.innerText = isWaitingCaptcha ? i18n[lang]["waitingCaptcha"] : i18n[lang]["statusPaused"];
    }

    if (historyView && historyView.classList.contains("active-view")) {
      renderHistoryView();
    }
  }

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

    if (settingsThemeDropdown) {
      settingsThemeDropdown.value = theme;
    }
    chrome.storage.local.set({ uiTheme: theme });
  }

  function setRingMode(mode) {
    if (ringIdleState) ringIdleState.style.display = mode === "idle" ? "flex" : "none";
    if (countDisplay) countDisplay.style.display = mode === "active" ? "" : "none";
    if (counterLabel) counterLabel.style.display = mode === "active" ? "" : "none";
  }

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
        x: 100,
        y: 100,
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
    if (status === "running") statusText.innerText = i18n[currentLang]["statusRunning"];
    else if (status === "paused") statusText.innerText = i18n[currentLang]["statusPaused"];
    else if (status === "finished") statusText.innerText = i18n[currentLang]["statusFinished"];
    else if (status === "error") statusText.innerText = i18n[currentLang]["toastError"] || "Error";
    else statusText.innerText = i18n[currentLang]["statusIdle"];

    statusText.className = `status-value status-${status}`;

    if (pulseDot) {
      pulseDot.classList.toggle("active", status === "running");
      pulseDot.style.background = status === "paused" ? "var(--warning)" : "var(--accent-2)";
    }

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
        Object.values(i18n).some(
          (dict) =>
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

        if (data && data.selectorDrift && count === 0) {
          statusText.innerText = i18n[currentLang]["selectorDriftStatus"] || "Check Selectors";
          statusText.className = "status-value status-warning";
          activityLog.innerText =
            i18n[currentLang]["activitySelectorDrift"] ||
            "No matching listings found — site layout may have changed.";
        } else {
          activityLog.innerText =
            data && (data.early || data.empty)
              ? i18n[currentLang]["activityStopped"]
              : i18n[currentLang]["activityDownload"];
        }
        updateProgress();
      } else if (status === "error") {
        progressContainer.classList.remove("active");
        activityLog.classList.add("active");
        if (metricsRow) metricsRow.classList.add("hidden");
        activityLog.innerText =
          typeof data === "string" && data ? data : i18n[currentLang]["toastError"] || "Extraction failed";
      } else {
        progressContainer.classList.remove("active");
        activityLog.classList.remove("active");
        if (metricsRow) metricsRow.classList.add("hidden");
        if (progressRing) progressRing.style.strokeDashoffset = 364.42;
        activityLog.innerText = i18n[currentLang]["activityReady"];
        PopupMetrics.resetDisplay();
      }
    }

    if (downloadExcelBtn) downloadExcelBtn.disabled = count === 0;
    if (copyEmailsBtn) copyEmailsBtn.disabled = count === 0;
  }

  function getSettings() {
    return {
      notifyCaptcha: notifyCaptchaCheckbox.checked,
      notifyFinish: notifyFinishCheckbox.checked,
      autoExport: autoExportCheckbox ? autoExportCheckbox.checked : false,
      deepEmailLookup: Boolean(deepEmailLookupCheckbox?.checked || gmapsDeepLookupCheckbox?.checked),
    };
  }

  async function sendMessageToTab(message, callback, retryCount = 0) {
    const [currTab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!currTab || !currTab.id || !isUrlValid(currTab.url)) {
      console.warn("Cannot send message: No active compatible tab found.");
      if (callback) callback(null);
      return;
    }

    if (currTab.status === "loading" && retryCount < 3) {
      console.log("Tab is loading, retrying in 1s...");
      if (retryCount === 0 && activityLog) {
        activityLog.innerText = "Connecting to page...";
        activityLog.classList.add("active");
      }
      setTimeout(() => sendMessageToTab(message, callback, retryCount + 1), 1000);
      return;
    }

    chrome.tabs.sendMessage(currTab.id, message, async (response) => {
      if (chrome.runtime.lastError) {
        const errorMsg = chrome.runtime.lastError.message;
        console.warn("Message error:", errorMsg);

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
            const matchedPortal = detectPortalFromUrl(currTab.url);
            const scriptToInject = matchedPortal ? matchedPortal.script : "dist/arbeitsagentur_script.js";

            await chrome.scripting.executeScript({
              target: { tabId: currTab.id },
              files: [scriptToInject],
            });
            setTimeout(() => sendMessageToTab(message, callback, retryCount + 1), 500);
          } catch (injectError) {
            console.error("Injection failed:", injectError);
            if (callback) callback(null);
          }
        } else if (callback) {
          callback(null);
        }
        return;
      }
      if (callback) callback(response);
    });
  }

  function syncSettings() {
    sendMessageToTab({ settings: getSettings() });
  }

  function saveSettings() {
    chrome.storage.local.set(getSettings());
    syncSettings();
  }

  function handleLimitUpdate() {
    const rawVal = parseInt(limitInput.value);
    const newLimit = isNaN(rawVal) || rawVal < 1 ? 50 : rawVal;

    if (gmapsLimitInput && gmapsLimitInput.value !== String(newLimit)) {
      gmapsLimitInput.value = String(newLimit);
    }

    chrome.storage.local.set({ targetLimit: newLimit });
    updateProgress();

    if (activePortalLabel) {
      chrome.storage.local.get(["portalLimits"], (res) => {
        const limits = res.portalLimits || {};
        const key = activePortalLabel.toLowerCase().replace(/[^a-z]/g, "");
        limits[key] = newLimit;
        chrome.storage.local.set({ portalLimits: limits });
      });
    }

    sendMessageToTab({ action: "updateLimit", limit: newLimit }, () => { });
  }

  function refreshCurrentTabOffers() {
    if (!tab || !tab.id || !isUrlValid(tab.url)) return;
    sendMessageToTab({ action: "getInitialInfo" }, (response) => {
      if (!response) return;
      if (response.total !== undefined && response.total !== null) {
        totalDisplay.innerText = response.total;
        updateProgress();
      }
      if (
        response.runLimit &&
        (response.isScraping || response.isPaused) &&
        String(limitInput.value) !== String(response.runLimit)
      ) {
        limitInput.value = response.runLimit;
        if (gmapsLimitInput) gmapsLimitInput.value = String(response.runLimit);
      }
      if (response.scrapedCount !== undefined) {
        const displayCount =
          response.runLimit && response.runCount !== undefined ? response.runCount : response.scrapedCount;
        countDisplay.innerText = displayCount;
        updateProgress(displayCount);
      }
      if (response.isScraping) {
        updateUI(response.isPaused ? "paused" : "running");
      } else if (response.scrapedCount > 0) {
        updateUI("finished");
      } else {
        updateUI("idle");
      }

      if ((response.total === undefined || response.total === null) && !response.isScraping) {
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

  async function loadState() {
    const result = await new Promise((resolve) => {
      chrome.storage.local.get(POPUP_STORAGE_KEYS, resolve);
    });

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

    if (deepEmailLookupCheckbox || gmapsDeepLookupCheckbox) {
      let resolvedDeep = result.deepEmailLookup === true;
      if (typeof chrome !== "undefined" && chrome.permissions && chrome.permissions.contains) {
        const hasPerm = await new Promise((resolve) => {
          chrome.permissions.contains({ origins: ["http://*/*", "https://*/*"] }, resolve);
        });
        resolvedDeep = resolveDeepEmailSetting(result.deepEmailLookup, hasPerm);
        if (!hasPerm && result.deepEmailLookup) {
          chrome.storage.local.set({ deepEmailLookup: false });
        }
      }
      if (deepEmailLookupCheckbox) deepEmailLookupCheckbox.checked = resolvedDeep;
      if (gmapsDeepLookupCheckbox) gmapsDeepLookupCheckbox.checked = resolvedDeep;
    }

    if (result.scrapedData) {
      const restoredCount = resolveRestoredCount(result.lastDisplayCount, result.scrapedData);
      countDisplay.innerText = restoredCount;
      downloadExcelBtn.disabled = result.scrapedData.length === 0;
      if (copyEmailsBtn) copyEmailsBtn.disabled = result.scrapedData.length === 0;
      updateProgress();
    }

    const portalKey = activePortalLabel ? activePortalLabel.toLowerCase().replace(/[^a-z]/g, "") : "";
    if (result.targetLimit && !(portalKey && uiPrefs.portalLimits && uiPrefs.portalLimits[portalKey])) {
      limitInput.value = result.targetLimit;
      if (gmapsLimitInput) gmapsLimitInput.value = String(result.targetLimit);
      updateProgress();
    } else if (gmapsLimitInput) {
      gmapsLimitInput.value = limitInput.value;
    }

    const startup = resolveStartupState(result, tab, activePortalLabel);

    if (startup.mode === "check_other_tab") {
      chrome.tabs.get(startup.otherTabId, (otherTab) => {
        if (chrome.runtime.lastError || !otherTab) {
          chrome.storage.local.set({ isScraping: false, isPaused: false, activeTabId: null });
          updateUI(result.scrapedData && result.scrapedData.length > 0 ? "finished" : "idle");
          refreshCurrentTabOffers();
        } else {
          showConflictBanner({
            otherTabId: startup.otherTabId,
            portalName: startup.activePortal,
            strings: i18n[currentLang],
            updateUI,
            toastContainer,
          });
          updateUI("idle");
        }
      });
    } else if (startup.mode === "query_active_tab") {
      sendMessageToTab({ action: "getInitialInfo" }, (response) => {
        if (response && (response.isScraping || response.isPaused)) {
          if (response.total !== undefined && response.total !== null) {
            totalDisplay.innerText = response.total;
          }
          if (response.runLimit && String(limitInput.value) !== String(response.runLimit)) {
            limitInput.value = response.runLimit;
            if (gmapsLimitInput) gmapsLimitInput.value = String(response.runLimit);
          }
          if (response.scrapedCount !== undefined) {
            const displayCount =
              response.runLimit && response.runCount !== undefined ? response.runCount : response.scrapedCount;
            countDisplay.innerText = displayCount;
            updateProgress(displayCount);
          }
          updateUI(response.isPaused ? "paused" : "running");
        } else {
          showResumeBanner({
            leadCount: result.scrapedData ? result.scrapedData.length : 0,
            strings: i18n[currentLang],
            activePortalLabel,
          });
          updateUI("idle");
        }
      });
    } else if (startup.mode === "conflict") {
      showConflictBanner({
        otherTabId: startup.otherTabId,
        portalName: startup.activePortal,
        strings: i18n[currentLang],
        updateUI,
        toastContainer,
      });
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

  function ensureXlsxLoaded() {
    if (typeof XLSX !== "undefined") return Promise.resolve();
    if (xlsxLoadPromise) return xlsxLoadPromise;
    xlsxLoadPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "xlsx.mini.min.js";
      s.onload = () => resolve();
      s.onerror = (err) => {
        xlsxLoadPromise = null;
        reject(err);
      };
      document.head.appendChild(s);
    });
    return xlsxLoadPromise;
  }

  function fetchCurrentDataset(cb) {
    sendMessageToTab({ action: "getData" }, (response) => {
      if (response && response.data && response.data.length > 0) {
        cb(response.data);
      } else {
        chrome.storage.local.get(["scrapedData"], (res) => {
          cb((res && res.scrapedData) || []);
        });
      }
    });
  }

  function triggerExport(isAuto = false, explicitData = null) {
    const doExport = async (data) => {
      if (!data || data.length === 0) return;
      try {
        await ensureXlsxLoaded();
        downloadExcel(data);
        const toastKey = isAuto ? "toastAutoExported" : "toastExported";
        showToast(toastContainer, i18n[currentLang][toastKey], "success");
      } catch (err) {
        console.error("Failed to export leads:", err);
        showToast(toastContainer, i18n[currentLang]["toastError"], "error");
      }
    };

    if (explicitData) {
      doExport(explicitData);
      return;
    }

    fetchCurrentDataset((allData) => {
      const scoped = getFilteredData ? getFilteredData(allData) : allData;
      doExport(scoped.length > 0 || !isAuto ? scoped : allData);
    });
  }

  function syncLeadMutations(nextList, removedCount = 1, toastKey = "toastLeadDeleted", removedKeys = []) {
    const remainingPortalCount = activePortalLabel
      ? nextList.filter((d) => d && d.source === activePortalLabel).length
      : nextList.length;
    countDisplay.innerText = String(nextList.length === 0 ? 0 : remainingPortalCount || nextList.length);
    const empty = nextList.length === 0;
    if (downloadExcelBtn) downloadExcelBtn.disabled = empty;
    if (copyEmailsBtn) copyEmailsBtn.disabled = empty;
    updateProgress();
    const payload = {
      scrapedData: nextList,
      lastDisplayCount: remainingPortalCount || nextList.length,
    };
    if (Array.isArray(removedKeys) && removedKeys.length > 0) {
      payload.scrapedDataSync = {
        nonce: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        action: "remove",
        keys: removedKeys,
      };
    }
    chrome.storage.local.set(payload, () => {
      renderPreviewTable(nextList);
      const tpl = i18n[currentLang][toastKey] || "Updated leads";
      showToast(toastContainer, tpl.replace("{count}", String(removedCount)), "info");
    });
  }

  // Initialize telemetry and preview controllers
  PopupMetrics.init({
    elapsedTime: document.getElementById("elapsed-time"),
    scrapeSpeed: document.getElementById("scrape-speed"),
    etaTime: document.getElementById("eta-time"),
    limitInput,
    getI18nString: (key) => i18n[currentLang][key],
  });

  const { updatePreviewFromStorage, renderPreviewTable, getFilteredData } = createPreviewController({
    previewSection: document.getElementById("preview-section"),
    previewCount: document.getElementById("preview-count"),
    previewTbody: document.getElementById("preview-tbody"),
    previewEmpty: document.getElementById("preview-empty"),
    previewTableWrap: document.getElementById("preview-table-wrap"),
    previewFooterNote: document.getElementById("preview-footer-note"),
    previewToolbar: document.getElementById("preview-toolbar"),
    previewSearch: document.getElementById("preview-search"),
    previewPortalPills: document.getElementById("preview-portal-pills"),
    previewClearFilteredBtn: document.getElementById("preview-clear-filtered-btn"),
    sendMessageToTab,
    getStrings: () => i18n[currentLang],
    onFilterChange: ({ filtered }) => {
      lastFilteredCount = filtered;
      updateExportButtonCounts(filtered);
    },
    onDeleteLead: (targetLead) => {
      const targetKey = leadIdentityKey(targetLead);
      chrome.storage.local.get(["scrapedData"], (res) => {
        const current = Array.isArray(res && res.scrapedData) ? res.scrapedData : [];
        let deleted = false;
        const next = current.filter((item) => {
          if (!deleted && leadIdentityKey(item) === targetKey) {
            deleted = true;
            return false;
          }
          return true;
        });
        syncLeadMutations(next, 1, "toastLeadDeleted", [targetKey]);
      });
    },
    onClearFiltered: ({ portal, query }) => {
      chrome.storage.local.get(["scrapedData"], (res) => {
        const current = Array.isArray(res && res.scrapedData) ? res.scrapedData : [];
        const matched = new Set(filterPreviewLeads(current, { portal, query }));
        if (matched.size === 0) return;
        const descTpl =
          i18n[currentLang]?.clearFilteredDesc ||
          "Are you sure you want to delete all {count} matching lead(s) from this view?";
        openConfirmModal({
          title: i18n[currentLang]?.clearFilteredTitle || "Clear Matching Leads",
          desc: descTpl.replace("{count}", String(matched.size)),
          onConfirm: () => {
            const removedKeys = Array.from(matched).map(leadIdentityKey);
            const next = current.filter((item) => !matched.has(item));
            syncLeadMutations(next, matched.size, "toastFilteredCleared", removedKeys);
          },
        });
      });
    },
  });
  refreshPreviewOnLang = () => updatePreviewFromStorage(true);

  // Wire all DOM & runtime event listeners synchronously before async init
  tabJobs.addEventListener("click", () => switchTab(tabJobs));
  tabGmaps.addEventListener("click", () => switchTab(tabGmaps));
  if (tabHistory) {
    tabHistory.addEventListener("click", () => switchTab(tabHistory));
  }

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

  if (headerLangSelect) {
    headerLangSelect.addEventListener("change", (e) => applyLanguage(e.target.value));
  }
  if (settingsLangDropdown) {
    settingsLangDropdown.addEventListener("change", (e) => applyLanguage(e.target.value));
  }

  themeToggleBtn.addEventListener("click", () => {
    let effectiveTheme = currentTheme;
    if (currentTheme === "system") {
      effectiveTheme = document.body.hasAttribute("data-theme") ? "dark" : "light";
    }
    applyTheme(effectiveTheme === "light" ? "dark" : "light");
  });

  if (settingsThemeDropdown) {
    settingsThemeDropdown.addEventListener("change", (e) => applyTheme(e.target.value));
  }

  notifyCaptchaCheckbox.addEventListener("change", saveSettings);
  notifyFinishCheckbox.addEventListener("change", saveSettings);
  if (autoExportCheckbox) {
    autoExportCheckbox.addEventListener("change", saveSettings);
  }
  function bindDeepLookupToggle(sourceEl, mirrorEl) {
    if (!sourceEl) return;
    sourceEl.addEventListener("change", () => {
      if (mirrorEl) mirrorEl.checked = sourceEl.checked;
      if (sourceEl.checked) {
        if (typeof chrome !== "undefined" && chrome.permissions && chrome.permissions.request) {
          chrome.permissions.request({ origins: ["http://*/*", "https://*/*"] }, (granted) => {
            sourceEl.checked = Boolean(granted);
            if (mirrorEl) mirrorEl.checked = Boolean(granted);
            chrome.storage.local.set({ deepEmailLookup: Boolean(granted) });
            syncSettings();
            if (granted) {
              showToast(
                toastContainer,
                i18n[currentLang]?.deepEmailPermissionGranted || "Website permissions granted",
                "success"
              );
            } else {
              showToast(
                toastContainer,
                i18n[currentLang]?.deepEmailPermissionDenied || "Permissions required for deep lookup",
                "warning"
              );
            }
          });
        } else {
          saveSettings();
        }
      } else {
        saveSettings();
      }
    });
  }

  bindDeepLookupToggle(deepEmailLookupCheckbox, gmapsDeepLookupCheckbox);
  bindDeepLookupToggle(gmapsDeepLookupCheckbox, deepEmailLookupCheckbox);

  limitInput.addEventListener("input", handleLimitUpdate);
  limitInput.addEventListener("change", handleLimitUpdate);

  if (maxBtn) {
    maxBtn.addEventListener("click", () => {
      const totalText = (totalDisplay.innerText || "").replace(/[^0-9]/g, "");
      const total = parseInt(totalText);
      if (total && total > 0) {
        limitInput.value = total;
        limitInput.dispatchEvent(new Event("change"));
        maxBtn.style.background = "rgba(99, 102, 241, 0.4)";
        setTimeout(() => {
          maxBtn.style.background = "";
        }, 300);
      }
    });
  }

  startBtn.addEventListener("click", async () => {
    const limit = parseInt(limitInput.value) || 50;
    chrome.storage.local.set({ targetLimit: limit });

    const [currTab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!currTab || !currTab.id || !isUrlValid(currTab.url)) {
      showToast(toastContainer, i18n[currentLang]["openPortalFirst"], "warning");
      if (activityLog) {
        activityLog.innerText = i18n[currentLang]["openPortalFirst"];
      }
      const portalGrid = document.querySelector(".portals-grid");
      if (portalGrid) {
        portalGrid.style.transition = "transform 0.15s ease";
        portalGrid.style.transform = "scale(1.02)";
        setTimeout(() => {
          portalGrid.style.transform = "";
        }, 300);
      }
      return;
    }

    const lockState = await new Promise((resolve) => {
      chrome.storage.local.get(["scrapedData", "isScraping", "activeTabId", "activePortal"], resolve);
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
        showConflictBanner({
          otherTabId: lockState.activeTabId,
          portalName: lockState.activePortal,
          strings: i18n[currentLang],
          updateUI,
          toastContainer,
        });
        showToast(toastContainer, i18n[currentLang]["conflictBannerTitle"], "warning");
        return;
      } else {
        await new Promise((resolve) => {
          chrome.storage.local.set({ isScraping: false, isPaused: false, activeTabId: null }, resolve);
        });
      }
    }

    const portalForTab = detectPortalFromUrl(currTab.url)?.label || activePortalLabel || "";
    const existingLeads = Array.isArray(lockState?.scrapedData) ? lockState.scrapedData : [];
    const existingPortalCount = portalForTab
      ? existingLeads.filter((d) => d && d.source === portalForTab).length
      : 0;

    let effectiveLimit = limit;
    if (existingPortalCount > 0 && effectiveLimit <= existingPortalCount) {
      effectiveLimit = existingPortalCount + limit;
      limitInput.value = String(effectiveLimit);
      if (gmapsLimitInput) gmapsLimitInput.value = String(effectiveLimit);
      chrome.storage.local.set({ targetLimit: effectiveLimit });
      if (portalForTab) {
        chrome.storage.local.get(["portalLimits"], (res) => {
          const limits = (res && res.portalLimits) || {};
          const key = portalForTab.toLowerCase().replace(/[^a-z]/g, "");
          limits[key] = effectiveLimit;
          chrome.storage.local.set({ portalLimits: limits });
        });
      }
    }

    sendMessageToTab(
      { action: "start", limit: effectiveLimit, perRunLimit: false, tabId: currTab.id, settings: getSettings() },
      (response) => {
        if (response && response.status === "started") {
          if (countDisplay) {
            if (countDisplay._countTimer) {
              clearInterval(countDisplay._countTimer);
              countDisplay._countTimer = null;
            }
            countDisplay._targetCount = null;
            countDisplay.innerText = String(existingPortalCount);
          }
          updateProgress(existingPortalCount);
          chrome.storage.local.set({ lastDisplayCount: existingPortalCount });
          updateUI("running");
        } else if (!response) {
          statusText.innerText = i18n[currentLang]["refreshPage"];
          showToast(toastContainer, i18n[currentLang]["refreshPage"], "warning");
        }
      }
    );
  });

  pauseBtn.addEventListener("click", () => {
    sendMessageToTab({ action: "pause" }, (response) => {
      if (response && response.status === "paused") {
        updateUI("paused");
      }
    });
  });

  resumeBtn.addEventListener("click", () => {
    sendMessageToTab({ action: "resume" }, (response) => {
      if (response && response.status === "resumed") {
        updateUI("running");
      }
    });
  });

  stopBtn.addEventListener("click", () => {
    sendMessageToTab({ action: "stop" }, (response) => {
      if (response && response.status === "stopped") {
        updateUI("idle");
      }
    });
  });

  if (replayOnboardingBtn) {
    replayOnboardingBtn.addEventListener("click", () => {
      PopupOnboarding.show(0);
    });
  }

  resetBtn.addEventListener("click", () => {
    openConfirmModal({
      title: i18n[currentLang]["modalTitle"],
      desc: i18n[currentLang]["modalDesc"],
      onConfirm: () => {
        chrome.storage.local.get(["activeTabId", "gmapsBatchState"], (lockRes) => {
          const prevTabId = lockRes?.activeTabId || lockRes?.gmapsBatchState?.tabId || null;
          const finishResetUi = () => {
            countDisplay.innerText = "0";
            totalDisplay.innerText = "\u2014";
            downloadExcelBtn.disabled = true;
            if (copyEmailsBtn) copyEmailsBtn.disabled = true;
            lastFilteredCount = 0;
            updateExportButtonCounts(0);
            renderPreviewTable([]);
            updateProgress();
            updateUI("idle");
            PopupGmaps.updateQueueStatus({ active: false });
            if (typeof chrome.runtime?.sendMessage === "function") {
              chrome.runtime.sendMessage({ action: "badgeClear", tabId: tab?.id || prevTabId || undefined });
            }
            showToast(toastContainer, i18n[currentLang]["toastReset"], "info");
            if (tab && tab.id && isUrlValid(tab.url)) {
              sendMessageToTab({ action: "countResults" }, (countResponse) => {
                if (countResponse && countResponse.total !== undefined) {
                  totalDisplay.innerText = countResponse.total;
                  updateProgress();
                }
              });
            }
          };

          const clearStorageAndFinish = () => {
            const batchReset = lockRes?.gmapsBatchState
              ? { ...lockRes.gmapsBatchState, active: false }
              : undefined;
            const patch = {
              scrapedData: [],
              isScraping: false,
              isPaused: false,
              activeTabId: null,
              lastDisplayCount: 0,
              ...(batchReset ? { gmapsBatchState: batchReset } : {}),
            };
            const keysToRemove = [...PORTAL_SESSION_KEYS, "waitingForCaptcha"];
            if (typeof chrome.storage.local.remove === "function") {
              chrome.storage.local.remove(keysToRemove, () => {
                chrome.storage.local.set(patch, finishResetUi);
              });
            } else {
              chrome.storage.local.set(patch, finishResetUi);
            }
          };

          if (prevTabId && chrome.tabs && typeof chrome.tabs.sendMessage === "function") {
            chrome.tabs.sendMessage(prevTabId, { action: "reset" }, () => {
              void chrome.runtime?.lastError;
              if (tab && tab.id && tab.id !== prevTabId && isUrlValid(tab.url)) {
                sendMessageToTab({ action: "reset" }, () => clearStorageAndFinish());
              } else {
                clearStorageAndFinish();
              }
            });
          } else if (tab && tab.id && isUrlValid(tab.url)) {
            sendMessageToTab({ action: "reset" }, () => clearStorageAndFinish());
          } else {
            clearStorageAndFinish();
          }
        });
      },
    });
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

  PopupGmaps.init({
    keywordInput: gmapsKeyword,
    cityInput: gmapsCity,
    keywordDropdown: document.getElementById("gmaps-keyword-dropdown"),
    cityDropdown: document.getElementById("gmaps-city-dropdown"),
    searchBtn: gmapsSearchBtn,
    queueListEl: document.getElementById("gmaps-queue-list"),
    queueAddBtn: document.getElementById("gmaps-queue-add-btn"),
    queueRunBtn: document.getElementById("gmaps-queue-run-btn"),
    queueStopBtn: document.getElementById("gmaps-queue-stop-btn"),
    queueClearBtn: document.getElementById("gmaps-queue-clear-btn"),
    queueStatusEl: document.getElementById("gmaps-queue-status"),
    gmapsLimitInput,
    getLimit: () => parseInt(limitInput.value, 10) || 50,
    onLimitChange: (val) => {
      limitInput.value = String(val);
      handleLimitUpdate();
    },
    getSettings,
    toastContainer,
    getI18nString: (key) => i18n[currentLang][key],
    onSearchComplete: () => tabJobs.click(),
  });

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
          const msg = (i18n[currentLang]["toastEmailsCopied"] || "Copied {count} emails to clipboard").replace(
            "{count}",
            result.count
          );
          showToast(toastContainer, msg, "success");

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

      fetchCurrentDataset((allData) => {
        const scoped = getFilteredData ? getFilteredData(allData) : allData;
        doCopy(scoped);
      });
    });
  }

  if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener("click", () => {
      openConfirmModal({
        title: i18n[currentLang]["clearHistoryTitle"],
        desc: i18n[currentLang]["clearHistoryDesc"],
        onConfirm: () => {
          chrome.storage.local.set(
            {
              scrapingHistory: [],
              sessionDatasets: {},
              lifetimeStats: { totalLeads: 0, totalChecked: 0, sessionsCount: 0, portalStats: {} },
            },
            () => {
              renderHistoryView();
              showToast(toastContainer, i18n[currentLang]["toastReset"], "info");
            }
          );
        },
      });
    });
  }

  chrome.runtime.onMessage.addListener((request) => {
    if (request.action === "gmapsQueueProgress") {
      PopupGmaps.updateQueueStatus(request);
      return;
    }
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
        activityLog.classList.add("active", "throttling");
        activityLog.innerText = `⏳ ${i18n[currentLang]["throttling"]}`;
      } else {
        const displayCount =
          request.runLimit && request.runCount !== undefined
            ? request.runCount
            : request.portalCount !== undefined
              ? request.portalCount
              : request.count;
        const isEditingLimit =
          typeof document !== "undefined" &&
          (document.activeElement === limitInput || document.activeElement === gmapsLimitInput);
        if (request.runLimit && !isEditingLimit && String(limitInput.value) !== String(request.runLimit)) {
          limitInput.value = request.runLimit;
          if (gmapsLimitInput) gmapsLimitInput.value = String(request.runLimit);
        }
        animateCount(countDisplay, displayCount);
        const sessionCount = request.runCount !== undefined ? request.runCount : displayCount;
        PopupMetrics.updateMetrics(displayCount || 0, sessionCount || 0);
        activityLog.classList.remove("throttling");
        if (request.currentTitle) {
          activityLog.innerText = _decodeEntities(request.currentTitle);
        }
        updateProgress(displayCount);
        downloadExcelBtn.disabled = false;
        if (copyEmailsBtn) copyEmailsBtn.disabled = false;
        updatePreviewFromStorage();
      }
    } else if (request.action === "finished") {
      const displayCount =
        request.runLimit && request.runCount !== undefined
          ? request.runCount
          : request.portalCount !== undefined
            ? request.portalCount
            : request.count;
      if (request.runLimit && String(limitInput.value) !== String(request.runLimit)) {
        limitInput.value = request.runLimit;
        if (gmapsLimitInput) gmapsLimitInput.value = String(request.runLimit);
      }
      animateCount(countDisplay, displayCount);
      updateProgress(displayCount);
      activityLog.classList.remove("throttling");
      if (!(request.early || request.empty || request.selectorDrift)) {
        fireConfetti();
      }
      setTimeout(() => {
        updateUI("finished", request);
      }, 420);
      downloadExcelBtn.disabled = false;
      if (copyEmailsBtn) copyEmailsBtn.disabled = false;
      const count = displayCount || 0;
      const sessionCount = request.runCount !== undefined ? request.runCount : count;
      chrome.storage.local.set({ lastDisplayCount: count });
      PopupMetrics.saveFinalMetrics(count, sessionCount);
      if (request.selectorDrift && count === 0) {
        showToast(
          toastContainer,
          i18n[currentLang]["toastSelectorDrift"] || "Portal layout may have changed (0 listings matched)",
          "warning"
        );
      } else {
        showToast(toastContainer, `${i18n[currentLang]["toastFinished"]} — ${count} leads`, "success");
      }
      if (historyView && historyView.classList.contains("active-view")) {
        renderHistoryView();
      }
      updatePreviewFromStorage(true);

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

  // Async startup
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
      if (gmapsLimitInput) gmapsLimitInput.value = String(uiPrefs.portalLimits[key]);
      updateProgress();
    }
  }

  await loadState();
  updatePreviewFromStorage(true);
  PopupOnboarding.checkAndShow();
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => {
    bindPopup();
  });
}

