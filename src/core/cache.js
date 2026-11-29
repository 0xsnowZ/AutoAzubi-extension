/**
 * cache.js — Bounded persistent LRU cache backed by chrome.storage.local.
 */
import { StorageHelper } from "./storage.js";

const DEFAULT_MAX_ENTRIES = 500;
const DEFAULT_POSITIVE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const DEFAULT_NEGATIVE_TTL_MS = 24 * 60 * 60 * 1000;

export class PersistentLRUCache {
  constructor({
    storageKey,
    maxEntries = DEFAULT_MAX_ENTRIES,
    positiveTtlMs = DEFAULT_POSITIVE_TTL_MS,
    negativeTtlMs = DEFAULT_NEGATIVE_TTL_MS,
  }) {
    this.storageKey = storageKey;
    this.maxEntries = maxEntries;
    this.positiveTtlMs = positiveTtlMs;
    this.negativeTtlMs = negativeTtlMs;

    this._entries = new Map();
    this._hydrated = false;
    this._hydratePromise = null;
    this._writePromise = Promise.resolve();
    this._clearGeneration = 0;
  }

  get size() {
    return this._entries.size;
  }

  _isExpired(entry, now = Date.now()) {
    return Boolean(entry && typeof entry.expiresAt === "number" && entry.expiresAt <= now);
  }

  _evictOverflow() {
    while (this._entries.size > this.maxEntries) {
      const oldestKey = this._entries.keys().next().value;
      if (oldestKey === undefined) break;
      this._entries.delete(oldestKey);
    }
  }

  async hydrate() {
    if (this._hydrated) return;
    if (this._hydratePromise) return this._hydratePromise;

    const genAtStart = this._clearGeneration;
    this._hydratePromise = (async () => {
      try {
        const stored = await StorageHelper.get(this.storageKey, null);
        if (this._clearGeneration !== genAtStart) return;
        if (Array.isArray(stored)) {
          const now = Date.now();
          for (const item of stored) {
            if (!Array.isArray(item) || item.length < 2) continue;
            const [key, entry] = item;
            if (!this._isExpired(entry, now) && !this._entries.has(key)) {
              this._entries.set(key, entry);
            }
          }
          this._evictOverflow();
        }
      } catch {
        // Ignore storage read errors in restricted contexts
      } finally {
        this._hydrated = true;
        this._hydratePromise = null;
      }
    })();

    return this._hydratePromise;
  }

  has(key) {
    const entry = this._entries.get(key);
    if (!entry) return false;
    if (this._isExpired(entry)) {
      this._entries.delete(key);
      return false;
    }
    return true;
  }

  get(key) {
    const entry = this._entries.get(key);
    if (!entry) return undefined;
    if (this._isExpired(entry)) {
      this._entries.delete(key);
      return undefined;
    }
    this._entries.delete(key);
    this._entries.set(key, entry);
    return entry.value;
  }

  set(key, value) {
    const ttl = value ? this.positiveTtlMs : this.negativeTtlMs;
    const entry = {
      value,
      expiresAt: Date.now() + ttl,
    };
    if (this._entries.has(key)) {
      this._entries.delete(key);
    }
    this._entries.set(key, entry);
    this._evictOverflow();
    return this;
  }

  async getAsync(key) {
    await this.hydrate();
    return this.get(key);
  }

  async setAsync(key, value) {
    await this.hydrate();
    this.set(key, value);
    return this.flush();
  }

  async flush() {
    const snapshot = Array.from(this._entries.entries());
    this._writePromise = this._writePromise
      .catch(() => {})
      .then(() => StorageHelper.set(this.storageKey, snapshot));
    return this._writePromise;
  }

  clear() {
    this._clearGeneration++;
    this._entries.clear();
    this._hydrated = false;
    this._hydratePromise = null;
  }

  async clearAll() {
    this.clear();
    this._hydrated = true;
    await StorageHelper.remove(this.storageKey);
  }
}

