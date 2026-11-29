/**
 * messaging.js — Runtime messaging, audio playback, throttling notifications, and auto-export triggers.
 */
import { sleep } from "./dom.js";

export function safeSendMessage(message) {
  try {
    if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
      const maybePromise = chrome.runtime.sendMessage(message);
      if (maybePromise && typeof maybePromise.catch === "function") {
        return maybePromise.catch(() => {});
      }
      return maybePromise;
    }
  } catch {
    // Runtime context invalidated or popup closed
  }
}

export function playAudioSafely(audio) {
  if (audio && typeof audio.play === "function") {
    return audio.play().catch(() => {});
  }
}

export async function sleepWithThrottle(ms, tabId = null) {
  if (ms >= 200) {
    safeSendMessage({
      action: "progress",
      status: "throttling",
      delay: ms,
      ...(tabId ? { tabId } : {}),
    });
  }
  return sleep(ms);
}

/**
 * Creates a chrome.runtime.onMessage listener with common scraper actions built in.
 */
export function createScraperMessageHandler(getState, callbacks) {
  return (request, sender, sendResponse) => {
    if (request.settings) {
      if (callbacks.onSettings) callbacks.onSettings(request.settings);
      if (!request.action) {
        sendResponse({ status: "settings_applied" });
        return true;
      }
    }

    const action = request.action;
    if (!action) return;

    if (callbacks[action]) {
      callbacks[action](request, sendResponse);
      return true;
    }

    switch (action) {
      case "pause":
        if (callbacks.onPause) callbacks.onPause();
        sendResponse({ status: "paused" });
        return true;

      case "resume":
        if (callbacks.onResume) callbacks.onResume();
        sendResponse({ status: "resumed" });
        return true;

      case "stop":
        if (callbacks.onStop) callbacks.onStop();
        sendResponse({ status: "stopped" });
        return true;

      case "updateLimit":
        if (callbacks.onUpdateLimit) callbacks.onUpdateLimit(request.limit);
        sendResponse({ status: "updated" });
        return true;

      case "getInitialInfo":
        chrome.storage.local.get(["scrapedData"], (res) => {
          const state = getState();
          sendResponse({
            isScraping: state.isScraping,
            isPaused: state.isPaused,
            scrapedCount: res.scrapedData ? res.scrapedData.length : 0,
          });
        });
        return true;

      case "getData":
        chrome.storage.local.get(["scrapedData"], (res) => {
          sendResponse({ data: res.scrapedData || [] });
        });
        return true;

      default:
        return false;
    }
  };
}

/**
 * Automatically export scraped leads to Excel if autoExport setting is enabled.
 */
export async function triggerAutoExport(data, settings) {
  if (!settings || !settings.autoExport || !data || data.length === 0) {
    return false;
  }
  try {
    if (typeof window !== "undefined" && typeof window.downloadExcel === "function") {
      window.downloadExcel(data);
      return true;
    }
    if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
      const resp = await chrome.runtime.sendMessage({ action: "inject_export_libs" });
      if (resp && resp.success && typeof window !== "undefined" && typeof window.downloadExcel === "function") {
        window.downloadExcel(data);
        return true;
      }
    }
  } catch (err) {
    console.error("[AutoAzubi] Auto-export error:", err);
  }
  return false;
}

