/**
 * storage.js — Clean Promise wrappers for chrome.storage.local operations.
 */

export const StorageHelper = {
  get: (keys, defaultValue) =>
    new Promise((resolve) => {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        if (typeof keys === "string") {
          chrome.storage.local.get([keys], (res) => {
            resolve(res && res[keys] !== undefined ? res[keys] : defaultValue);
          });
        } else {
          chrome.storage.local.get(keys, (res) => resolve(res || {}));
        }
      } else {
        resolve(typeof keys === "string" ? defaultValue : {});
      }
    }),
  set: (keyOrObject, value) =>
    new Promise((resolve) => {
      const payload = typeof keyOrObject === "string" ? { [keyOrObject]: value } : keyOrObject;
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set(payload, resolve);
      } else {
        resolve();
      }
    }),
  setMultiple: (obj) =>
    new Promise((resolve) => {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set(obj, resolve);
      } else {
        resolve();
      }
    }),
  remove: (keys) =>
    new Promise((resolve) => {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.remove(keys, resolve);
      } else {
        resolve();
      }
    }),
};

