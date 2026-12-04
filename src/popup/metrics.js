export const PopupMetrics = {
  _etaInterval: null,
  _scrapeStartTime: null,
  _lastKnownCount: 0,

  _elapsedTimeEl: null,
  _scrapeSpeedEl: null,
  _etaTimeEl: null,
  _limitInput: null,
  _getI18nString: null,

  init({ elapsedTime, scrapeSpeed, etaTime, limitInput, getI18nString }) {
    this._elapsedTimeEl = elapsedTime;
    this._scrapeSpeedEl = scrapeSpeed;
    this._etaTimeEl = etaTime;
    this._limitInput = limitInput;
    this._getI18nString = getI18nString || ((key) => key);
  },

  startEtaTimer() {
    chrome.storage.local.get(["scrapeStartTime"], (result) => {
      this._scrapeStartTime = result.scrapeStartTime || Date.now();
      if (!result.scrapeStartTime) {
        chrome.storage.local.set({ scrapeStartTime: this._scrapeStartTime });
      }
      this.stopEtaTimer();
      this._etaInterval = setInterval(() => this._tickElapsed(), 1000);
      this._tickElapsed();
    });
  },

  stopEtaTimer() {
    if (this._etaInterval) {
      clearInterval(this._etaInterval);
      this._etaInterval = null;
    }
  },

  resetDisplay() {
    if (this._elapsedTimeEl) this._elapsedTimeEl.textContent = "0:00";
    if (this._scrapeSpeedEl) this._scrapeSpeedEl.textContent = "\u2014";
    if (this._etaTimeEl) this._etaTimeEl.textContent = "\u2014";
    this._scrapeStartTime = null;
    this._lastKnownCount = 0;
    chrome.storage.local.remove(["scrapeStartTime", "finalElapsed", "finalSpeed"]);
  },

  _tickElapsed() {
    if (!this._scrapeStartTime || !this._elapsedTimeEl) return;
    const elapsed = Math.floor((Date.now() - this._scrapeStartTime) / 1000);
    this._elapsedTimeEl.textContent = this._formatTimer(elapsed);
  },

  updateMetrics(count, sessionCount = count) {
    if (!this._scrapeStartTime) return;
    this._lastKnownCount = count;
    const elapsedSec = (Date.now() - this._scrapeStartTime) / 1000;
    const measuredCount = sessionCount !== undefined && sessionCount !== null ? sessionCount : count;

    if (this._scrapeSpeedEl && elapsedSec >= 2 && measuredCount > 0) {
      const speed = (measuredCount / elapsedSec) * 60;
      this._scrapeSpeedEl.textContent = speed.toFixed(1) + (this._getI18nString("metricsPerMin") || "/min");
    }

    const target = parseInt(this._limitInput?.value) || 50;
    if (this._etaTimeEl && count >= target) {
      this._etaTimeEl.textContent = this._getI18nString("metricsDone") || "Done";
    } else if (this._etaTimeEl && measuredCount > 0 && count < target && elapsedSec > 0) {
      const rate = measuredCount / elapsedSec;
      const remaining = (target - count) / rate;
      this._etaTimeEl.textContent = "~" + this._formatTimer(Math.ceil(remaining));
    }
  },

  saveFinalMetrics(count, sessionCount = count) {
    if (!this._scrapeStartTime) return;
    const elapsedSec = (Date.now() - this._scrapeStartTime) / 1000;
    const elapsedMin = elapsedSec / 60;
    const measuredCount = sessionCount !== undefined && sessionCount !== null ? sessionCount : count;
    const finalElapsed = this._formatTimer(Math.floor(elapsedSec));
    const finalSpeed =
      elapsedMin > 0.1
        ? (measuredCount / elapsedMin).toFixed(1) + (this._getI18nString("metricsPerMin") || "/min")
        : "\u2014";

    chrome.storage.local.set({ finalElapsed, finalSpeed });

    if (this._elapsedTimeEl) this._elapsedTimeEl.textContent = finalElapsed;
    if (this._scrapeSpeedEl) this._scrapeSpeedEl.textContent = finalSpeed;
    if (this._etaTimeEl) this._etaTimeEl.textContent = this._getI18nString("metricsDone") || "Done";
  },

  restoreFinished(metricsRow, storageResult) {
    if (!metricsRow) return;
    const elapsed = storageResult.finalElapsed;
    const speed = storageResult.finalSpeed;
    if (elapsed || speed) {
      metricsRow.classList.remove("hidden");
      if (this._elapsedTimeEl) this._elapsedTimeEl.textContent = elapsed || "\u2014";
      if (this._scrapeSpeedEl) this._scrapeSpeedEl.textContent = speed || "\u2014";
      if (this._etaTimeEl) this._etaTimeEl.textContent = this._getI18nString("metricsDone") || "Done";
    } else {
      metricsRow.classList.add("hidden");
    }
  },

  _formatTimer(totalSec) {
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}:${sec.toString().padStart(2, "0")}`;
  },
};

