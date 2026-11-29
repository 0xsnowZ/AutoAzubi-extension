export const POPUP_STORAGE_KEYS = [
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

export function isUrlValid(url) {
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

export function resolveDeepEmailSetting(storedPref, hasPermission) {
  return Boolean(hasPermission && storedPref !== false);
}

export function resolveRestoredCount(lastDisplayCount, scrapedData) {
  if (lastDisplayCount !== undefined && lastDisplayCount !== null) {
    return lastDisplayCount;
  }
  return Array.isArray(scrapedData) ? scrapedData.length : 0;
}

export function computeProgressPercent(currentCount, rawLimit) {
  const current = parseInt(currentCount, 10) || 0;
  const parsedLimit = parseInt(rawLimit, 10);
  const target = parsedLimit > 0 ? parsedLimit : 1;
  return Math.min(Math.max((current / target) * 100, 0), 100);
}

export function clampLimitWithTotal(currentLimitRaw, totalRaw) {
  const current = parseInt(currentLimitRaw, 10) || 50;
  const total = parseInt(totalRaw, 10);
  return total > 0 ? Math.min(current, total) : current;
}

export function resolveStartupState(result, currentTab, currentPortalLabel) {
  if (!result || !result.isScraping) {
    return {
      mode: result && result.scrapedData && result.scrapedData.length > 0 ? "finished" : "idle",
    };
  }
  const isDifferentTab = Boolean(
    result.activeTabId && currentTab && currentTab.id && result.activeTabId !== currentTab.id
  );
  const isSamePortal =
    !result.activePortal || !currentPortalLabel || result.activePortal === currentPortalLabel;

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

