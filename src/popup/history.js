import { AutoAzubiI18n } from "./i18n.js";
import { downloadExcel } from "./export.js";

export const PopupHistory = {
  _portalColors: {
    Arbeitsagentur: "#6366f1",
    "Ausbildung.de": "#3b82f6",
    "Aubi-Plus.de": "#10b981",
    "Azubi.de": "#f59e0b",
    "Google Maps": "#06b6d4",
    DasÖrtliche: "#06b6d4",
    Unknown: "#8b5cf6",
  },

  _getOrMigrateStats(storageResult, historyList) {
    if (storageResult && storageResult.lifetimeStats && typeof storageResult.lifetimeStats.totalLeads === "number") {
      return storageResult.lifetimeStats;
    }

    const stats = {
      totalLeads: 0,
      totalChecked: 0,
      sessionsCount: 0,
      portalStats: {},
    };

    const history = historyList || storageResult.scrapingHistory || [];
    history.forEach((s) => {
      const p = s.portal || "Unknown";
      const leads = s.leadsFound || 0;
      const checked = s.totalChecked || leads;

      stats.totalLeads += leads;
      stats.totalChecked += checked;
      stats.sessionsCount += 1;

      if (!stats.portalStats[p]) {
        stats.portalStats[p] = { leads: 0, checked: 0 };
      }
      stats.portalStats[p].leads += leads;
      stats.portalStats[p].checked += checked;
    });

    return stats;
  },

  render(listEl, emptyEl, currentLang, options = {}) {
    if (!listEl || !emptyEl) return;

    chrome.storage.local.get(
      ["scrapingHistory", "lifetimeStats", "scrapedData", "sessionDatasets", "uiLang"],
      (result) => {
        const browserCode =
          (typeof navigator !== "undefined" && navigator.language && navigator.language.slice(0, 2).toLowerCase()) ||
          "en";
        const lang = currentLang || result.uiLang || (["de", "fr", "ar", "en"].includes(browserCode) ? browserCode : "en");
        const localeMap = { de: "de-DE", fr: "fr-FR", ar: "ar-SA", en: "en-US" };
        const activeLocale = localeMap[lang] || "en-US";

        const history = result.scrapingHistory || [];
        const stats = this._getOrMigrateStats(result, history);
        const sessionDatasets = result.sessionDatasets || {};
        const liveData = Array.isArray(result.scrapedData) ? result.scrapedData : [];

        const strings = AutoAzubiI18n[lang] || AutoAzubiI18n.en || {};
        const getStr = (key, fallback) => strings[key] || fallback || key;

        this._renderLifetimeDashboard(stats, history, getStr);

        if (history.length === 0) {
          emptyEl.classList.remove("hidden");
          listEl.querySelectorAll(".history-card").forEach((c) => c.remove());
          return;
        }

        emptyEl.classList.add("hidden");
        listEl.querySelectorAll(".history-card").forEach((c) => c.remove());

        history.forEach((s) => {
          const date = new Date(s.date);
          const dateStr = date.toLocaleDateString(activeLocale, {
            day: "2-digit",
            month: "short",
            year: "numeric",
          });
          const timeStr = date.toLocaleTimeString(activeLocale, {
            hour: "2-digit",
            minute: "2-digit",
          });
          const dur = this.formatDuration(s.durationMs || 0);
          const speed = s.durationMs > 6000 ? (s.leadsFound / (s.durationMs / 60000)).toFixed(1) + "/min" : "\u2014";

          const card = document.createElement("div");
          card.className = "history-card";

          const dot = document.createElement("div");
          dot.className = "timeline-dot";
          const pColor = this._portalColors[s.portal] || this._portalColors.Unknown;
          dot.style.background = pColor;

          const body = document.createElement("div");
          body.className = "timeline-body";

          const top = document.createElement("div");
          top.className = "timeline-top";
          const badge = document.createElement("span");
          badge.className = "history-portal-badge";
          badge.textContent = s.portal || getStr("unknownPortal", "Unknown");
          badge.style.color = pColor;
          badge.style.background = `${pColor}18`;

          const leadsSpan = document.createElement("span");
          leadsSpan.className = "history-leads-count";
          leadsSpan.textContent = s.leadsFound + " ";
          const unitSpan = document.createElement("span");
          unitSpan.className = "history-leads-unit";
          unitSpan.textContent = getStr("leadsUnit", "leads");
          leadsSpan.appendChild(unitSpan);
          top.append(badge, leadsSpan);

          const meta = document.createElement("div");
          meta.className = "timeline-meta";
          const timeSpan = document.createElement("span");
          timeSpan.textContent = `${timeStr} \u00B7 ${dateStr}`;
          const pills = document.createElement("span");
          pills.className = "timeline-pills";
          const speedPill = document.createElement("span");
          speedPill.className = "timeline-pill";
          speedPill.textContent = speed;
          const durPill = document.createElement("span");
          durPill.className = "timeline-pill";
          durPill.textContent = dur;
          pills.append(speedPill, durPill);
          meta.append(timeSpan, pills);

          body.append(top, meta);

          const sessionLeads =
            (Array.isArray(sessionDatasets[s.id]) && sessionDatasets[s.id].length > 0
              ? sessionDatasets[s.id]
              : liveData.filter((d) => d && d.sessionId === s.id)) || [];

          if (sessionLeads.length > 0) {
            const actions = document.createElement("div");
            actions.className = "history-export-actions";

            const xlsxBtn = document.createElement("button");
            xlsxBtn.type = "button";
            xlsxBtn.className = "history-export-btn";
            xlsxBtn.dataset.exportFormat = "xlsx";
            xlsxBtn.textContent = `↓ ${getStr("historyDownloadExcel", "Excel")}`;
            xlsxBtn.addEventListener("click", () => {
              if (options.onExportExcel) options.onExportExcel(sessionLeads, s);
              else downloadExcel(sessionLeads);
            });

            actions.appendChild(xlsxBtn);
            body.appendChild(actions);
          }

          card.append(dot, body);
          listEl.appendChild(card);
        });
      }
    );
  },

  _renderLifetimeDashboard(stats, history, getStr) {
    const totalLeadsEl = document.getElementById("lifetime-total-leads");
    const discoveryRateEl = document.getElementById("lifetime-discovery-rate");
    const totalSessionsEl = document.getElementById("lifetime-total-sessions");
    const sessionsBadgeEl = document.getElementById("lifetime-sessions-badge");
    const portalDistSummaryEl = document.getElementById("portal-dist-summary");
    const portalDistBarEl = document.getElementById("portal-dist-bar");
    const portalDistLegendEl = document.getElementById("portal-dist-legend");

    const totalLeads = stats.totalLeads || 0;
    const totalChecked = stats.totalChecked || totalLeads;
    const totalSessions = stats.sessionsCount || (history ? history.length : 0);

    if (totalLeadsEl) totalLeadsEl.textContent = totalLeads.toLocaleString();

    if (discoveryRateEl) {
      if (totalChecked > 0 && totalLeads > 0) {
        const rate = Math.min(100, Math.round((totalLeads / totalChecked) * 100));
        discoveryRateEl.textContent = `${rate}%`;
      } else if (totalLeads > 0) {
        discoveryRateEl.textContent = "100%";
      } else {
        discoveryRateEl.textContent = "\u2014";
      }
    }

    if (totalSessionsEl) totalSessionsEl.textContent = String(totalSessions);
    if (sessionsBadgeEl) {
      sessionsBadgeEl.textContent = `${totalSessions} ${
        totalSessions === 1 ? getStr("sessionUnit", "session") : getStr("sessionsUnit", "sessions")
      }`;
    }

    const portalMap = stats.portalStats || {};
    const portalEntries = Object.entries(portalMap).filter(([, data]) => data.leads > 0);

    if (portalDistSummaryEl) {
      portalDistSummaryEl.textContent = `${portalEntries.length} ${
        portalEntries.length === 1 ? getStr("portalUnit", "portal") : getStr("portalsUnit", "portals")
      }`;
    }

    if (portalDistBarEl) {
      portalDistBarEl.replaceChildren();
      if (totalLeads === 0 || portalEntries.length === 0) {
        const emptySeg = document.createElement("div");
        emptySeg.className = "portal-dist-segment portal-dist-segment--empty";
        emptySeg.style.width = "100%";
        portalDistBarEl.appendChild(emptySeg);
      } else {
        portalEntries.sort((a, b) => b[1].leads - a[1].leads);

        portalEntries.forEach(([portal, data]) => {
          const pct = Math.max(1, ((data.leads / totalLeads) * 100).toFixed(1));
          const seg = document.createElement("div");
          seg.className = "portal-dist-segment";
          seg.style.width = `${pct}%`;
          const color = this._portalColors[portal] || this._portalColors.Unknown;
          seg.style.backgroundColor = color;
          seg.title = `${portal}: ${data.leads} ${getStr("leadsUnit", "leads")} (${pct}%)`;
          portalDistBarEl.appendChild(seg);
        });
      }
    }

    if (portalDistLegendEl) {
      portalDistLegendEl.replaceChildren();
      if (totalLeads === 0 || portalEntries.length === 0) {
        const emptyMsg = document.createElement("div");
        emptyMsg.className = "portal-dist-empty";
        emptyMsg.textContent = getStr("noDistributionData", "No distribution data yet");
        portalDistLegendEl.appendChild(emptyMsg);
      } else {
        portalEntries.forEach(([portal, data]) => {
          const pct = Math.round((data.leads / totalLeads) * 100);
          const color = this._portalColors[portal] || this._portalColors.Unknown;

          const item = document.createElement("div");
          item.className = "portal-legend-item";

          const dot = document.createElement("span");
          dot.className = "portal-legend-dot";
          dot.style.backgroundColor = color;

          const name = document.createElement("span");
          name.className = "portal-legend-name";
          name.textContent = portal;

          const count = document.createElement("span");
          count.className = "portal-legend-count";
          count.textContent = data.leads.toLocaleString();

          const pill = document.createElement("span");
          pill.className = "portal-legend-pct";
          pill.textContent = `${pct}%`;
          pill.style.color = color;
          pill.style.backgroundColor = `${color}15`;

          item.append(dot, name, count, pill);
          portalDistLegendEl.appendChild(item);
        });
      }
    }
  },

  formatDuration(ms) {
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    if (min === 0) return `${sec}s`;
    return `${min}m ${sec}s`;
  },
};

