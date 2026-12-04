const PREVIEW_MAX_ROWS = 50;

function truncate(str, max) {
  return str.length > max ? str.slice(0, max - 1) + "\u2026" : str;
}

export function leadIdentityKey(row) {
  if (!row) return "";
  return `${String(row.email || "").trim().toLowerCase()}|${String(row.company || "").trim().toLowerCase()}|${row.extractedAt || ""}`;
}

export function filterPreviewLeads(data, { portal = "all", query = "" } = {}) {
  const list = Array.isArray(data) ? data : [];
  const q = (query || "").trim().toLowerCase();
  return list.filter((row) => {
    if (!row) return false;
    if (portal && portal !== "all" && row.source !== portal) return false;
    if (!q) return true;
    const haystack = [row.company, row.jobTitle, row.email, row.address, row.contact, row.source]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function createPreviewController({
  previewSection,
  previewCount,
  previewTbody,
  previewEmpty,
  previewTableWrap,
  previewFooterNote,
  previewToolbar,
  previewSearch,
  previewPortalPills,
  previewClearFilteredBtn,
  sendMessageToTab,
  getStrings,
  onDeleteLead,
  onClearFiltered,
  onFilterChange,
}) {
  let lastPreviewUpdate = 0;
  let previewThrottleTimer = null;
  let rawData = [];
  let activePortal = "all";
  let searchQuery = "";
  let expandedLeadKey = null;

  function renderPortalPills() {
    if (!previewPortalPills) return;
    const counts = new Map();
    for (const row of rawData) {
      if (!row) continue;
      const src = row.source || "Unknown";
      counts.set(src, (counts.get(src) || 0) + 1);
    }

    if (activePortal !== "all" && !counts.has(activePortal)) {
      activePortal = "all";
    }

    const strings = (getStrings && getStrings()) || {};
    const allLabel = strings.previewAllFilter || "All";
    const pills = [
      { key: "all", label: `${allLabel} (${rawData.length})` },
      ...Array.from(counts.entries()).map(([portal, count]) => ({
        key: portal,
        label: `${portal} (${count})`,
      })),
    ];

    const frag = document.createDocumentFragment();
    for (const pill of pills) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `preview-portal-pill${activePortal === pill.key ? " active" : ""}`;
      btn.textContent = pill.label;
      btn.addEventListener("click", () => {
        activePortal = pill.key;
        renderPreviewTable(rawData);
      });
      frag.appendChild(btn);
    }
    previewPortalPills.replaceChildren(frag);
  }

  function createDetailRow(row, strings = {}) {
    const trDetail = document.createElement("tr");
    trDetail.className = "preview-detail-row";
    const td = document.createElement("td");
    td.colSpan = 4;

    const grid = document.createElement("div");
    grid.className = "preview-detail-grid";

    const addField = (label, val) => {
      if (!val) return;
      const line = document.createElement("div");
      const b = document.createElement("strong");
      b.textContent = `${label}: `;
      line.append(b, document.createTextNode(val));
      grid.appendChild(line);
    };

    addField(strings.detailRole || "Role", row.jobTitle);
    addField(strings.detailAddress || "Address", row.address);
    addField(strings.detailContact || "Contact", row.contact);
    addField(strings.detailPhone || "Phone", row.phone);
    addField(strings.detailPortal || "Portal", row.source);

    const web = row.website || row.link;
    if (web && /^https?:\/\//i.test(web)) {
      const line = document.createElement("div");
      const b = document.createElement("strong");
      b.textContent = `${strings.detailWebsite || "Website"}: `;
      const a = document.createElement("a");
      a.href = web;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = truncate(web, 46);
      line.append(b, a);
      grid.appendChild(line);
    }

    td.appendChild(grid);
    trDetail.appendChild(td);
    return trDetail;
  }

  function renderPreviewTable(data) {
    if (!previewTbody || !previewCount || !previewEmpty || !previewTableWrap) return;
    rawData = Array.isArray(data) ? data : [];

    const filtered = filterPreviewLeads(rawData, { portal: activePortal, query: searchQuery });
    const isFiltering = activePortal !== "all" || Boolean(searchQuery.trim());
    previewCount.textContent = isFiltering ? `${filtered.length}/${rawData.length}` : String(rawData.length);

    if (previewToolbar) {
      previewToolbar.classList.toggle("hidden", rawData.length === 0);
    }
    if (previewClearFilteredBtn) {
      previewClearFilteredBtn.classList.toggle("hidden", filtered.length === 0);
    }

    renderPortalPills();

    if (onFilterChange) {
      onFilterChange({ total: rawData.length, filtered: filtered.length, isFiltering });
    }

    if (rawData.length === 0 || filtered.length === 0) {
      const strings = (getStrings && getStrings()) || {};
      const emptyTitle = previewEmpty.querySelector(".empty-state-title");
      if (emptyTitle) {
        emptyTitle.textContent =
          rawData.length > 0
            ? strings.previewNoMatches || "No leads match the active filter"
            : strings.previewEmpty || "No data extracted yet";
      }
      previewEmpty.classList.remove("hidden");
      previewTableWrap.classList.add("hidden");
      previewTbody.replaceChildren();
      if (previewFooterNote) previewFooterNote.classList.add("hidden");
      return;
    }

    previewEmpty.classList.add("hidden");
    previewTableWrap.classList.remove("hidden");

    if (previewSection && !previewSection.open) {
      return;
    }

    const strings = (getStrings && getStrings()) || {};
    const recent = filtered.slice(-PREVIEW_MAX_ROWS).reverse();
    const fragment = document.createDocumentFragment();
    recent.forEach((row, i) => {
      const key = leadIdentityKey(row);
      const isExpanded = expandedLeadKey === key;

      const tr = document.createElement("tr");
      tr.className = `preview-row${isExpanded ? " expanded" : ""}`;
      tr.tabIndex = 0;
      tr.setAttribute("role", "button");
      tr.setAttribute("aria-expanded", String(isExpanded));

      const tdNum = document.createElement("td");
      tdNum.textContent = String(filtered.length - i);

      const tdCompany = document.createElement("td");
      tdCompany.title = [row.company, row.jobTitle].filter(Boolean).join(" — ");
      const chevronSpan = document.createElement("span");
      chevronSpan.className = "preview-row-chevron";
      chevronSpan.setAttribute("aria-hidden", "true");
      chevronSpan.textContent = "▸";
      const companyNameSpan = document.createElement("span");
      companyNameSpan.textContent = truncate(row.company || "\u2014", 19);
      tdCompany.append(chevronSpan, companyNameSpan);
      if (row.jobTitle) {
        const sub = document.createElement("span");
        sub.className = "preview-job-sub";
        sub.textContent = truncate(row.jobTitle, 24);
        tdCompany.appendChild(sub);
      }

      const tdEmail = document.createElement("td");
      tdEmail.textContent = truncate(row.email || "\u2014", 22);
      tdEmail.title = row.email || "";

      const tdAction = document.createElement("td");
      tdAction.className = "preview-col-action";
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "preview-delete-btn";
      delBtn.textContent = "×";
      delBtn.title = strings.previewRemoveLead || "Remove lead";
      delBtn.setAttribute("aria-label", `${strings.previewRemoveLead || "Remove"} ${row.company || row.email || "lead"}`);
      delBtn.addEventListener("click", (e) => {
        if (e && typeof e.stopPropagation === "function") e.stopPropagation();
        if (onDeleteLead) onDeleteLead(row);
      });
      tdAction.appendChild(delBtn);

      const toggleRow = () => {
        expandedLeadKey = expandedLeadKey === key ? null : key;
        renderPreviewTable(rawData);
      };
      tr.addEventListener("click", toggleRow);
      tr.addEventListener("keydown", (e) => {
        if (e && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          toggleRow();
        }
      });

      tr.append(tdNum, tdCompany, tdEmail, tdAction);
      fragment.appendChild(tr);
      if (isExpanded) {
        fragment.appendChild(createDetailRow(row, strings));
      }
    });
    previewTbody.replaceChildren(fragment);

    if (previewFooterNote) {
      if (isFiltering) {
        const tpl = strings.previewFilteredHint || "Showing {shown} matching leads ({total} total)";
        previewFooterNote.textContent = tpl
          .replace("{shown}", String(filtered.length))
          .replace("{total}", String(rawData.length));
        previewFooterNote.classList.remove("hidden");
      } else if (filtered.length > PREVIEW_MAX_ROWS) {
        const tpl =
          strings.previewFooterHint || "Showing recent {count} of {total} leads • Full dataset in Excel";
        previewFooterNote.textContent = tpl
          .replace("{count}", String(PREVIEW_MAX_ROWS))
          .replace("{total}", String(filtered.length));
        previewFooterNote.classList.remove("hidden");
      } else {
        previewFooterNote.classList.add("hidden");
      }
    }
  }

  function updatePreviewFromStorage(force = false) {
    const now = Date.now();
    if (!force && now - lastPreviewUpdate < 1000) {
      if (!previewThrottleTimer) {
        previewThrottleTimer = setTimeout(() => {
          previewThrottleTimer = null;
          updatePreviewFromStorage(false);
        }, 1000 - (now - lastPreviewUpdate));
      }
      return;
    }
    lastPreviewUpdate = now;
    if (previewThrottleTimer) {
      clearTimeout(previewThrottleTimer);
      previewThrottleTimer = null;
    }

    sendMessageToTab({ action: "getData" }, (response) => {
      if (response && response.data) {
        renderPreviewTable(response.data);
      } else {
        chrome.storage.local.get(["scrapedData"], (res) => {
          if (res.scrapedData) renderPreviewTable(res.scrapedData);
          else renderPreviewTable([]);
        });
      }
    });
  }

  if (previewSearch) {
    previewSearch.addEventListener("input", (e) => {
      searchQuery = (e && e.target ? e.target.value : previewSearch.value) || "";
      renderPreviewTable(rawData);
    });
  }

  if (previewClearFilteredBtn) {
    previewClearFilteredBtn.addEventListener("click", () => {
      if (onClearFiltered) {
        onClearFiltered({ portal: activePortal, query: searchQuery });
      }
    });
  }

  if (previewSection) {
    previewSection.addEventListener("toggle", () => {
      if (previewSection.open) {
        updatePreviewFromStorage(true);
      }
    });
  }

  return {
    updatePreviewFromStorage,
    renderPreviewTable,
    getFilteredData: (data = rawData) => filterPreviewLeads(data, { portal: activePortal, query: searchQuery }),
    getActiveFilter: () => ({ portal: activePortal, query: searchQuery }),
  };
}
