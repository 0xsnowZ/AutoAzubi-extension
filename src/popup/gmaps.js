import { showToast } from "./toast.js";
import {
  GMAPS_BATCH_STATE_KEY,
  GMAPS_QUEUE_STORAGE_KEY,
  buildGmapsQueueItems,
  buildGoogleMapsSearchUrl,
  parseCommaTokens,
} from "../background/queue.js";

function applyTokenSelection(currentVal, pickedItem) {
  if (!currentVal || !/[,;]/.test(currentVal)) return pickedItem;
  const parts = currentVal.split(/([,;]\s*)/);
  parts[parts.length - 1] = pickedItem;
  return parts.join("");
}

export const PopupGmaps = {
  INDUSTRIES: [
    "Systemintegration",
    "Softwareentwicklung",
    "Netzwerktechnik",
    "IT",
    "Pflege",
    "Klinik",
    "Krankenhaus",
    "Pflegedienst",
    "Altenpflege",
    "Sanitär",
    "Heizung",
    "Elektriker",
    "Einzelhandel",
    "Restaurant",
    "Gastro",
    "Hotel",
    "Spedition",
    "KFZ",
    "Automobil",
    "Marketing",
    "Handwerk",
  ],

  CITIES: [
    "Berlin",
    "München",
    "Hamburg",
    "Köln",
    "Frankfurt",
    "Stuttgart",
    "Düsseldorf",
    "Leipzig",
    "Dortmund",
    "Essen",
    "Bremen",
    "Dresden",
    "Hannover",
    "Nürnberg",
    "Duisburg",
    "Bochum",
    "Wuppertal",
    "Bielefeld",
    "Bonn",
    "Münster",
    "Karlsruhe",
    "Mannheim",
    "Augsburg",
    "Wiesbaden",
  ],

  INDUSTRY_HINTS: {
    Pflege: { en: "Healthcare / Care", fr: "Santé / Soins", ar: "الرعاية الصحية" },
    Klinik: { en: "Clinic", fr: "Clinique", ar: "عيادة" },
    Krankenhaus: { en: "Hospital", fr: "Hôpital", ar: "مستشفى" },
    Pflegedienst: { en: "Nursing Service", fr: "Soins à domicile", ar: "خدمات التمريض" },
    Altenpflege: { en: "Elder Care", fr: "Gériatrie", ar: "رعاية المسنين" },
    Sanitär: { en: "Plumbing / HVAC", fr: "Plomberie / Chauffage", ar: "السباكة" },
    Heizung: { en: "Heating", fr: "Chauffage", ar: "التدفئة" },
    Elektriker: { en: "Electrician", fr: "Électricien", ar: "كهربائي" },
    Einzelhandel: { en: "Retail", fr: "Commerce de détail", ar: "التجزئة" },
    Spedition: { en: "Logistics / Freight", fr: "Logistique", ar: "الشحن واللوجستيات" },
    Handwerk: { en: "Trades / Crafts", fr: "Artisanat", ar: "الحرف اليدوية" },
    Systemintegration: { en: "IT Systems", fr: "Systèmes IT", ar: "تكنولوجيا المعلومات" },
    Softwareentwicklung: { en: "Software Dev", fr: "Dév. logiciel", ar: "تطوير البرمجيات" },
    Netzwerktechnik: { en: "Networking", fr: "Réseaux", ar: "هندسة الشبكات" },
  },

  setupAutocomplete(inputEl, dropdownEl, list, onSelect, getI18nString, options = {}) {
    if (!inputEl || !dropdownEl) return;
    let selectedIndex = -1;
    const _getStr = getI18nString || ((key) => key);
    const getHintMap = options.getHints || (() => null);

    function setExpanded(isOpen) {
      inputEl.setAttribute("aria-expanded", isOpen ? "true" : "false");
    }

    function updateSelection(items) {
      items.forEach((it, idx) => {
        const isActive = idx === selectedIndex;
        it.classList.toggle("active", isActive);
        it.setAttribute("aria-selected", isActive ? "true" : "false");
        if (isActive) {
          it.scrollIntoView({ block: "nearest" });
        }
      });
    }

    function renderOptions(filterText = "") {
      const segment = filterText.split(/[,;]/).pop() || "";
      const query = segment.toLowerCase().trim();
      const hints = getHintMap();
      const lang = (document && document.documentElement && document.documentElement.lang) || "en";
      const matches = list.filter((item) => {
        if (item.toLowerCase().includes(query)) return true;
        const localizedHint = hints && hints[item] && hints[item][lang];
        return localizedHint ? localizedHint.toLowerCase().includes(query) : false;
      });

      dropdownEl.replaceChildren();
      selectedIndex = -1;

      if (matches.length === 0) {
        const empty = document.createElement("div");
        empty.className = "gmaps-autocomplete-item--empty";
        empty.textContent = _getStr("noSuggestions") || "No matching suggestions";
        dropdownEl.appendChild(empty);
      } else {
        matches.forEach((item) => {
          const div = document.createElement("div");
          div.className = "gmaps-autocomplete-item";
          div.setAttribute("role", "option");
          div.setAttribute("aria-selected", "false");
          div.dataset.value = item;
          const localizedHint = hints && hints[item] && lang !== "de" && hints[item][lang];
          div.textContent = localizedHint ? `${item} · ${localizedHint}` : item;
          div.addEventListener("mousedown", (e) => {
            e.preventDefault();
            inputEl.value = applyTokenSelection(inputEl.value, item);
            dropdownEl.classList.add("hidden");
            setExpanded(false);
            if (onSelect) onSelect(item);
          });
          dropdownEl.appendChild(div);
        });
      }
      dropdownEl.classList.remove("hidden");
      setExpanded(true);
    }

    inputEl.addEventListener("focus", () => {
      renderOptions(inputEl.value);
    });

    inputEl.addEventListener("input", () => {
      renderOptions(inputEl.value);
    });

    inputEl.addEventListener("keydown", (e) => {
      const items = dropdownEl.querySelectorAll(".gmaps-autocomplete-item");
      if (dropdownEl.classList.contains("hidden") || items.length === 0) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        selectedIndex = (selectedIndex + 1) % items.length;
        updateSelection(items);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        selectedIndex = (selectedIndex - 1 + items.length) % items.length;
        updateSelection(items);
      } else if (e.key === "Enter") {
        if (selectedIndex >= 0 && selectedIndex < items.length) {
          e.preventDefault();
          const chosen = items[selectedIndex].dataset?.value || items[selectedIndex].textContent;
          inputEl.value = applyTokenSelection(inputEl.value, chosen);
          dropdownEl.classList.add("hidden");
          setExpanded(false);
          if (onSelect) onSelect(chosen);
        }
      } else if (e.key === "Escape") {
        dropdownEl.classList.add("hidden");
        setExpanded(false);
      }
    });

    document.addEventListener("click", (e) => {
      if (!inputEl.contains(e.target) && !dropdownEl.contains(e.target)) {
        dropdownEl.classList.add("hidden");
        setExpanded(false);
      }
    });
  },

  _queueStatusEl: null,
  _getI18nString: null,
  _onBatchStateChange: null,

  updateQueueStatus(state) {
    if (this._onBatchStateChange) {
      this._onBatchStateChange(Boolean(state && state.active));
    }
    if (!this._queueStatusEl) return;
    if (state && state.active && state.total > 0) {
      const tpl = this._getI18nString ? this._getI18nString("gmapsQueueStatusRunning") : "";
      const text = (tpl && tpl !== "gmapsQueueStatusRunning" ? tpl : "Queue {current}/{total}: {label}")
        .replace("{current}", String((state.currentIndex || 0) + 1))
        .replace("{total}", String(state.total))
        .replace("{label}", state.currentLabel || "");
      this._queueStatusEl.textContent = text;
      this._queueStatusEl.classList.remove("hidden");
    } else {
      this._queueStatusEl.classList.add("hidden");
    }
  },

  init(opts) {
    const {
      keywordInput,
      cityInput,
      keywordDropdown,
      cityDropdown,
      searchBtn,
      queueListEl,
      queueAddBtn,
      queueRunBtn,
      queueStopBtn,
      queueClearBtn,
      queueStatusEl,
      gmapsLimitInput,
      getLimit,
      onLimitChange,
      getSettings,
      toastContainer,
      getI18nString,
      onSearchComplete,
    } = opts;

    this._queueStatusEl = queueStatusEl || null;
    this._getI18nString = getI18nString || ((k) => k);
    let queueItems = [];
    let batchActive = false;

    const renderQueue = () => {
      if (queueRunBtn) {
        queueRunBtn.disabled = queueItems.length === 0 || batchActive;
        queueRunBtn.classList.toggle("hidden", batchActive);
      }
      if (queueStopBtn) {
        queueStopBtn.classList.toggle("hidden", !batchActive);
        queueStopBtn.disabled = !batchActive;
      }
      if (queueClearBtn) {
        queueClearBtn.disabled = queueItems.length === 0 && !batchActive;
      }
      if (!queueListEl) return;

      queueListEl.replaceChildren();
      if (queueItems.length === 0) {
        queueListEl.classList.add("hidden");
        return;
      }
      queueListEl.classList.remove("hidden");

      const frag = document.createDocumentFragment();
      queueItems.forEach((item, idx) => {
        const chip = document.createElement("span");
        chip.className = "gmaps-queue-chip";
        const label = document.createElement("span");
        label.textContent = `${item.keyword} · ${item.city}`;
        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "gmaps-queue-chip-remove";
        removeBtn.textContent = "×";
        removeBtn.setAttribute("aria-label", `Remove ${item.keyword} ${item.city}`);
        removeBtn.addEventListener("click", () => {
          queueItems.splice(idx, 1);
          chrome.storage.local.set({ [GMAPS_QUEUE_STORAGE_KEY]: queueItems }, renderQueue);
        });
        chip.append(label, removeBtn);
        frag.appendChild(chip);
      });
      queueListEl.appendChild(frag);
    };

    this._onBatchStateChange = (isActive) => {
      batchActive = Boolean(isActive);
      renderQueue();
    };

    this.setupAutocomplete(
      keywordInput,
      keywordDropdown,
      this.INDUSTRIES,
      () => {
        if (cityInput && !cityInput.value.trim()) {
          cityInput.focus();
        }
      },
      getI18nString,
      { getHints: () => this.INDUSTRY_HINTS }
    );

    this.setupAutocomplete(cityInput, cityDropdown, this.CITIES, null, getI18nString);

    if (gmapsLimitInput && getLimit) {
      gmapsLimitInput.value = String(getLimit());
      const syncFromGmaps = () => {
        const val = Math.max(1, parseInt(gmapsLimitInput.value, 10) || 50);
        if (onLimitChange) onLimitChange(val);
      };
      gmapsLimitInput.addEventListener("input", syncFromGmaps);
      gmapsLimitInput.addEventListener("change", syncFromGmaps);
    }

    chrome.storage.local.get(
      ["lastGmapsKw", "lastGmapsCity", GMAPS_QUEUE_STORAGE_KEY, GMAPS_BATCH_STATE_KEY],
      (res) => {
        if (res.lastGmapsKw && keywordInput && !keywordInput.value) {
          keywordInput.value = res.lastGmapsKw;
        }
        if (res.lastGmapsCity && cityInput && !cityInput.value) {
          cityInput.value = res.lastGmapsCity;
        }
        if (Array.isArray(res[GMAPS_QUEUE_STORAGE_KEY])) {
          queueItems = res[GMAPS_QUEUE_STORAGE_KEY];
        }
        const b = res[GMAPS_BATCH_STATE_KEY];
        if (b && b.active && Array.isArray(b.items) && b.items.length > 0) {
          batchActive = true;
          const curr = b.items[b.currentIndex || 0];
          this.updateQueueStatus({
            active: true,
            currentIndex: b.currentIndex || 0,
            total: b.items.length,
            currentLabel: curr ? `${curr.keyword} · ${curr.city}` : "",
          });
        }
        renderQueue();
      }
    );

    if (keywordInput) {
      keywordInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && (!keywordDropdown || keywordDropdown.classList.contains("hidden"))) {
          e.preventDefault();
          if (cityInput && !cityInput.value.trim()) {
            cityInput.focus();
          } else if (searchBtn) {
            searchBtn.click();
          }
        }
      });
    }

    if (cityInput) {
      cityInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && (!cityDropdown || cityDropdown.classList.contains("hidden"))) {
          e.preventDefault();
          if (searchBtn) {
            searchBtn.click();
          }
        }
      });
    }

    if (queueAddBtn) {
      queueAddBtn.addEventListener("click", () => {
        const kw = (keywordInput ? keywordInput.value : "").trim();
        const city = (cityInput ? cityInput.value : "").trim();
        if (!kw && !city) {
          showToast(toastContainer, getI18nString("gmapsFillBoth"), "warning");
          return;
        }
        if (!kw) {
          showToast(toastContainer, getI18nString("gmapsFillIndustry"), "warning");
          return;
        }
        if (!city) {
          showToast(toastContainer, getI18nString("gmapsFillCity"), "warning");
          return;
        }
        const prevLen = queueItems.length;
        queueItems = buildGmapsQueueItems(kw, city, queueItems);
        const added = queueItems.length - prevLen;
        chrome.storage.local.set({ [GMAPS_QUEUE_STORAGE_KEY]: queueItems }, () => {
          renderQueue();
          if (added === 0) {
            showToast(toastContainer, getI18nString("gmapsQueueAllDuplicates") || "Already in queue", "info");
          } else {
            const msg = (getI18nString("gmapsQueueAdded") || "Added {count} search(es) to queue").replace(
              "{count}",
              String(added)
            );
            showToast(toastContainer, msg, "success");
          }
        });
      });
    }

    if (queueStopBtn) {
      queueStopBtn.addEventListener("click", () => {
        batchActive = false;
        this.updateQueueStatus({ active: false });
        renderQueue();
        if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
          const p = chrome.runtime.sendMessage({ action: "stopGmapsQueue" });
          if (p && typeof p.catch === "function") p.catch(() => {});
        }
        showToast(
          toastContainer,
          getI18nString("gmapsQueueStopped") || "Batch stopped — queued cities kept",
          "info"
        );
      });
    }

    if (queueClearBtn) {
      queueClearBtn.addEventListener("click", () => {
        queueItems = [];
        batchActive = false;
        this.updateQueueStatus({ active: false });
        chrome.storage.local.set({ [GMAPS_QUEUE_STORAGE_KEY]: [] }, renderQueue);
        if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
          const p = chrome.runtime.sendMessage({ action: "stopGmapsQueue" });
          if (p && typeof p.catch === "function") p.catch(() => {});
        }
      });
    }

    if (queueRunBtn) {
      queueRunBtn.addEventListener("click", () => {
        if (queueItems.length === 0) {
          const kw = (keywordInput ? keywordInput.value : "").trim();
          const city = (cityInput ? cityInput.value : "").trim();
          if (kw && city) {
            queueItems = buildGmapsQueueItems(kw, city, []);
          }
        }
        if (queueItems.length === 0) {
          showToast(toastContainer, getI18nString("gmapsQueueEmpty"), "warning");
          return;
        }
        batchActive = true;
        chrome.storage.local.set({ [GMAPS_QUEUE_STORAGE_KEY]: queueItems }, () => {
          renderQueue();
          if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
            chrome.runtime.sendMessage({
              action: "startGmapsQueue",
              items: queueItems,
              perCityLimit: getLimit ? getLimit() : 50,
              settings: getSettings ? getSettings() : {},
            });
          }
          const msg = (getI18nString("gmapsQueueStarted") || "Batch queue started ({count} searches)").replace(
            "{count}",
            String(queueItems.length)
          );
          showToast(toastContainer, msg, "success");
          if (onSearchComplete) onSearchComplete();
        });
      });
    }

    if (searchBtn) {
      searchBtn.addEventListener("click", () => {
        const kwRaw = (keywordInput ? keywordInput.value : "").trim();
        const cityRaw = (cityInput ? cityInput.value : "").trim();
        const kwTokens = parseCommaTokens(kwRaw);
        const cityTokens = parseCommaTokens(cityRaw);
        const kw = kwTokens[0] || kwRaw;
        const city = cityTokens[0] || cityRaw;

        if (!kw && !city) {
          showToast(toastContainer, getI18nString("gmapsFillBoth"), "warning");
          if (keywordInput) keywordInput.focus();
          return;
        }
        if (!kw) {
          showToast(toastContainer, getI18nString("gmapsFillIndustry"), "warning");
          if (keywordInput) keywordInput.focus();
          return;
        }
        if (!city) {
          showToast(toastContainer, getI18nString("gmapsFillCity"), "warning");
          if (cityInput) cityInput.focus();
          return;
        }

        if (kwTokens.length > 1 || cityTokens.length > 1) {
          showToast(
            toastContainer,
            getI18nString("gmapsMultiCitySearchHint") || "Opening first match — use + Queue to run all combinations",
            "info"
          );
        }

        chrome.storage.local.set({ lastGmapsKw: kw, lastGmapsCity: city }, () => {
          const searchUrl = buildGoogleMapsSearchUrl(kw, city);
          chrome.tabs.create({ url: searchUrl });
          if (onSearchComplete) onSearchComplete();
        });
      });
    }
  },
};

