import { createSvgIcon } from "../core/dom.js";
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

  const iconDiv = document.createElement("div");
  iconDiv.className = "resume-banner-icon";
  iconDiv.appendChild(
    createSvgIcon({
      width: 18,
      height: 18,
      children: [
        ["circle", { cx: 12, cy: 12, r: 10 }],
        ["polyline", { points: "12 6 12 12 16 14" }],
      ],
    })
  );

  const textDiv = document.createElement("div");
  textDiv.className = "resume-banner-text";
  const titleEl = document.createElement("strong");
  titleEl.className = "resume-banner-title-el";
  titleEl.textContent = strings["resumeBannerTitle"] || "Previous Session Interrupted";
  const descEl = document.createElement("span");
  descEl.className = "resume-banner-desc-el";
  descEl.textContent = descText;
  textDiv.append(titleEl, descEl);

  const dismissBtn = document.createElement("button");
  dismissBtn.type = "button";
  dismissBtn.className = "resume-banner-dismiss";
  dismissBtn.id = "resume-banner-dismiss";
  dismissBtn.title = dismissLabel;
  dismissBtn.setAttribute("aria-label", dismissLabel);
  dismissBtn.appendChild(
    createSvgIcon({
      width: 14,
      height: 14,
      children: [
        ["line", { x1: 18, y1: 6, x2: 6, y2: 18 }],
        ["line", { x1: 6, y1: 6, x2: 18, y2: 18 }],
      ],
    })
  );

  banner.append(iconDiv, textDiv, dismissBtn);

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

  const iconDiv = document.createElement("div");
  iconDiv.className = "resume-banner-icon";
  iconDiv.appendChild(
    createSvgIcon({
      width: 18,
      height: 18,
      children: [
        ["path", { d: "M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" }],
        ["line", { x1: 12, y1: 9, x2: 12, y2: 13 }],
        ["line", { x1: 12, y1: 17, x2: 12.01, y2: 17 }],
      ],
    })
  );

  const textDiv = document.createElement("div");
  textDiv.className = "resume-banner-text";
  const titleEl = document.createElement("strong");
  titleEl.className = "conflict-banner-title-el";
  titleEl.textContent = strings["conflictBannerTitle"] || "Extraction in Progress";
  const descEl = document.createElement("span");
  descEl.className = "conflict-banner-desc-el";
  descEl.textContent = descText;

  const actionsDiv = document.createElement("div");
  actionsDiv.className = "conflict-banner-actions";

  const switchBtn = document.createElement("button");
  switchBtn.type = "button";
  switchBtn.className = "conflict-btn-switch";
  switchBtn.id = "conflict-switch-btn";
  switchBtn.appendChild(
    createSvgIcon({
      width: 12,
      height: 12,
      children: [
        ["path", { d: "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" }],
        ["polyline", { points: "15 3 21 3 21 9" }],
        ["line", { x1: 10, y1: 14, x2: 21, y2: 3 }],
      ],
    })
  );
  const switchLabel = document.createElement("span");
  switchLabel.className = "conflict-switch-label-el";
  switchLabel.textContent = strings["conflictSwitchBtn"] || "Switch to Tab";
  switchBtn.appendChild(switchLabel);

  const stopBtn = document.createElement("button");
  stopBtn.type = "button";
  stopBtn.className = "conflict-btn-stop";
  stopBtn.id = "conflict-stop-btn";
  stopBtn.appendChild(
    createSvgIcon({
      width: 12,
      height: 12,
      children: [["rect", { x: 3, y: 3, width: 18, height: 18, rx: 2, ry: 2 }]],
    })
  );
  const stopLabel = document.createElement("span");
  stopLabel.className = "conflict-stop-label-el";
  stopLabel.textContent = strings["conflictStopBtn"] || "Stop Session";
  stopBtn.appendChild(stopLabel);

  actionsDiv.append(switchBtn, stopBtn);
  textDiv.append(titleEl, descEl, actionsDiv);

  const dismissBtn = document.createElement("button");
  dismissBtn.type = "button";
  dismissBtn.className = "resume-banner-dismiss";
  dismissBtn.id = "conflict-banner-dismiss";
  dismissBtn.title = dismissLabel;
  dismissBtn.setAttribute("aria-label", dismissLabel);
  dismissBtn.appendChild(
    createSvgIcon({
      width: 14,
      height: 14,
      children: [
        ["line", { x1: 18, y1: 6, x2: 6, y2: 18 }],
        ["line", { x1: 6, y1: 6, x2: 18, y2: 18 }],
      ],
    })
  );

  banner.append(iconDiv, textDiv, dismissBtn);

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
