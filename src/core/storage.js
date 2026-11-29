/**
 * storage.js — Clean Promise wrappers for chrome.storage.local operations.
 */

function readRuntimeError(opName) {
  const err = typeof chrome !== "undefined" ? chrome.runtime?.lastError : null;
  if (err) {
    console.warn(`[StorageHelper] ${opName} failed:`, err.message || err);
    return err.message || String(err);
  }
  return null;
}

export const StorageHelper = {
  get: (keys, defaultValue) =>
    new Promise((resolve) => {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        if (typeof keys === "string") {
          chrome.storage.local.get([keys], (res) => {
            readRuntimeError("get");
            resolve(res && res[keys] !== undefined ? res[keys] : defaultValue);
          });
        } else {
          chrome.storage.local.get(keys, (res) => {
            readRuntimeError("get");
            resolve(res || {});
          });
        }
      } else {
        resolve(typeof keys === "string" ? defaultValue : {});
      }
    }),
  set: (keyOrObject, value) =>
    new Promise((resolve) => {
      const payload = typeof keyOrObject === "string" ? { [keyOrObject]: value } : keyOrObject;
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set(payload, () => {
          const error = readRuntimeError("set");
          resolve({ ok: !error, ...(error ? { error } : {}) });
        });
      } else {
        resolve({ ok: true });
      }
    }),
  setMultiple: (obj) =>
    new Promise((resolve) => {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set(obj, () => {
          const error = readRuntimeError("setMultiple");
          resolve({ ok: !error, ...(error ? { error } : {}) });
        });
      } else {
        resolve({ ok: true });
      }
    }),
  remove: (keys) =>
    new Promise((resolve) => {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.remove(keys, () => {
          const error = readRuntimeError("remove");
          resolve({ ok: !error, ...(error ? { error } : {}) });
        });
      } else {
        resolve({ ok: true });
      }
    }),
};

