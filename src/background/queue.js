/**
 * queue.js — Helpers for building and managing Multi-City Google Maps batch search queues.
 */

export const GMAPS_QUEUE_STORAGE_KEY = "gmapsQueue";
export const GMAPS_BATCH_STATE_KEY = "gmapsBatchState";
export const MAX_QUEUE_ITEMS = 50;

export function parseCommaTokens(raw) {
  if (!raw || typeof raw !== "string") return [];
  const seen = new Set();
  const out = [];
  for (const part of raw.split(/[,;\n]+/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

export function buildGoogleMapsSearchUrl(keyword, city) {
  const kw = (keyword || "").trim();
  const c = (city || "").trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(kw)}+in+${encodeURIComponent(c)}`;
}

/**
 * Expand comma-separated industries x cities into deduplicated queue entries.
 */
export function buildGmapsQueueItems(industriesInput, citiesInput, existingQueue = []) {
  const industries = Array.isArray(industriesInput) ? industriesInput : parseCommaTokens(industriesInput);
  const cities = Array.isArray(citiesInput) ? citiesInput : parseCommaTokens(citiesInput);

  const items = Array.isArray(existingQueue) ? [...existingQueue] : [];
  const seenPairs = new Set(items.map((it) => `${(it.keyword || "").toLowerCase()}|${(it.city || "").toLowerCase()}`));

  for (const kw of industries) {
    for (const city of cities) {
      if (items.length >= MAX_QUEUE_ITEMS) break;
      const key = `${kw.toLowerCase()}|${city.toLowerCase()}`;
      if (seenPairs.has(key)) continue;
      seenPairs.add(key);
      items.push({
        keyword: kw,
        city,
        url: buildGoogleMapsSearchUrl(kw, city),
      });
    }
    if (items.length >= MAX_QUEUE_ITEMS) break;
  }
  return items;
}

/**
 * Compute next queue transition after a city finishes scraping.
 */
export function advanceQueueState(state) {
  if (!state || !state.active || !Array.isArray(state.items)) {
    return { done: true, nextState: { ...(state || {}), active: false }, nextItem: null };
  }
  const nextIndex = (state.currentIndex || 0) + 1;
  if (nextIndex >= state.items.length) {
    return {
      done: true,
      nextState: { ...state, currentIndex: nextIndex, active: false },
      nextItem: null,
    };
  }
  return {
    done: false,
    nextIndex,
    nextItem: state.items[nextIndex],
    nextState: { ...state, currentIndex: nextIndex, dispatchedIndex: state.currentIndex ?? 0, active: true },
  };
}

