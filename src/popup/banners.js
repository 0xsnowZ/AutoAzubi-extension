import { showToast } from "./toast.js";

function insertGlobalBanner(banner) {
  const tabsNav = document.querySelector(".tabs");
  if (tabsNav && tabsNav.parentNode) {
    tabsNav.parentNode.insertBefore(banner, tabsNav.nextSibling);
    return;
  }
  const controls = document.querySelector(".controls");
  if (controls && controls.parentNode) {
    controls.parentNode.insertBefore(banner, controls);
  }
}

export function showResumeBanner({ leadCount, portalName = "", strings = {} }) {
  const existing = document.getElementById("resume-banner");
  if (existing) existing.remove();

  const banner = document.createElement("div");
  banner.id = "resume-banner";
  banner.className = "resume-banner";
  banner.setAttribute("role", "status");
  const rawDesc = strings["resumeBannerDesc"] || "{count} leads saved. Navigate to portal and hit Start to resume.";
  const descText = portalName
    ? `${portalName}: ${rawDesc.replace("{count}", leadCount)}`
    : rawDesc.replace("{count}", leadCount);

  const dismissLabel = strings["dismissBtn"] || "Dismiss";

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
    <button type="button" class="resume-banner-dismiss" id="resume-banner-dismiss" title="" aria-label="">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <line x1="18" y1="6" x2="6" y2="18"></line>
        <line x1="6" y1="6" x2="18" y2="18"></line>
      </svg>
    </button>
  `;

  banner.querySelector(".resume-banner-title-el").textContent = strings["resumeBannerTitle"] || "Previous Session Interrupted";
  banner.querySelector(".resume-banner-desc-el").textContent = descText;
  const dismissBtn = banner.querySelector(".resume-banner-dismiss");
  dismissBtn.title = dismissLabel;
  dismissBtn.setAttribute("aria-label", dismissLabel);

  insertGlobalBanner(banner);

  // Dismiss only hides the notification banner without wiping recoverable pause flags.
  dismissBtn.addEventListener("click", () => {
    banner.remove();
  });
}

export function showConflictBanner({ otherTabId, portalName = "", strings = {}, updateUI, toastContainer }) {
  const existing = document.getElementById("conflict-banner");
  if (existing) existing.remove();

  const banner = document.createElement("div");
  banner.id = "conflict-banner";
  banner.className = "resume-banner conflict-banner";
  banner.setAttribute("role", "alert");
  const portal = portalName || strings["unknownPortal"] || "another tab";
  const descText = (
    strings["conflictBannerDesc"] || "Extraction is active on {portal}. Switch to that tab or stop it to begin here."
  ).replace("{portal}", portal);
  const dismissLabel = strings["dismissBtn"] || "Dismiss";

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
    <button type="button" class="resume-banner-dismiss" id="conflict-banner-dismiss" title="" aria-label="">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <line x1="18" y1="6" x2="6" y2="18"></line>
        <line x1="6" y1="6" x2="18" y2="18"></line>
      </svg>
    </button>
  `;

  banner.querySelector(".conflict-banner-title-el").textContent = strings["conflictBannerTitle"] || "Extraction in Progress";
  banner.querySelector(".conflict-banner-desc-el").textContent = descText;
  banner.querySelector(".conflict-switch-label-el").textContent = strings["conflictSwitchBtn"] || "Switch to Tab";
  banner.querySelector(".conflict-stop-label-el").textContent = strings["conflictStopBtn"] || "Stop Session";
  const dismissBtn = banner.querySelector(".resume-banner-dismiss");
  dismissBtn.title = dismissLabel;
  dismissBtn.setAttribute("aria-label", dismissLabel);

  insertGlobalBanner(banner);

  dismissBtn.addEventListener("click", () => {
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
        showToast(toastContainer, strings["toastFinished"] || "Session stopped", "success");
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
