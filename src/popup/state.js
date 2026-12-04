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

export const PORTAL_SESSION_KEYS = [
  "arbeitsagenturScrapingSession",
  "ausbildungScrapingSession",
  "aubiplusScrapingSession",
  "azubiScrapingSession",
  "gmapsScrapingSession",
];

function matchesDomain(hostname, domain) {
  return hostname === domain || hostname.endsWith("." + domain);
}

export function detectPortalFromUrl(url) {
  if (!url || typeof url !== "string") return null;
  try {
    const parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) return null;
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname || "/";
    if (matchesDomain(host, "arbeitsagentur.de")) {
      return { id: "arbeitsagentur-btn", label: "Arbeitsagentur", script: "dist/arbeitsagentur_script.js" };
    }
    if (matchesDomain(host, "ausbildung.de")) {
      return { id: "ausbildung-btn", label: "Ausbildung.de", script: "dist/ausbildung_script.js" };
    }
    if (matchesDomain(host, "aubi-plus.de")) {
      return { id: "aubiplus-btn", label: "Aubi-Plus.de", script: "dist/aubiplus_script.js" };
    }
    if (matchesDomain(host, "azubi.de")) {
      return { id: "azubi-btn", label: "Azubi.de", script: "dist/azubi_script.js" };
    }
    if (
      matchesDomain(host, "dasoertliche.de") ||
      host === "maps.google.com" ||
      host === "maps.google.de" ||
      ((matchesDomain(host, "google.com") || matchesDomain(host, "google.de")) && path.startsWith("/maps"))
    ) {
      return { id: null, label: "Google Maps", script: "dist/gmaps_script.js" };
    }
  } catch {
    return null;
  }
  return null;
}

export function isUrlValid(url) {
  return Boolean(detectPortalFromUrl(url));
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

