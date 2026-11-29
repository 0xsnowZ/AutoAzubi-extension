const PREVIEW_MAX_ROWS = 6;

function truncate(str, max) {
  return str.length > max ? str.slice(0, max - 1) + "\u2026" : str;
}

export function createPreviewController({
  previewSection,
  previewCount,
  previewTbody,
  previewEmpty,
  previewTableWrap,
  previewFooterNote,
  sendMessageToTab,
  getStrings,
}) {
  let lastPreviewUpdate = 0;
  let previewThrottleTimer = null;
  let lastRenderedLength = -1;
  let lastRenderedFirstEmail = null;

  function renderPreviewTable(data) {
    if (!previewTbody || !previewCount || !previewEmpty || !previewTableWrap) return;
    previewCount.textContent = data.length;
    if (data.length === 0) {
      lastRenderedLength = 0;
      lastRenderedFirstEmail = null;
      previewEmpty.classList.remove("hidden");
      previewTableWrap.classList.add("hidden");
      previewTbody.innerHTML = "";
      if (previewFooterNote) previewFooterNote.classList.add("hidden");
      return;
    }
    previewEmpty.classList.add("hidden");
    previewTableWrap.classList.remove("hidden");

    if (previewSection && !previewSection.open) {
      return;
    }

    const firstEmail = data.length > 0 ? data[data.length - 1].email : null;
    if (data.length === lastRenderedLength && firstEmail === lastRenderedFirstEmail) {
      return;
    }
    lastRenderedLength = data.length;
    lastRenderedFirstEmail = firstEmail;

    const recent = data.slice(-PREVIEW_MAX_ROWS).reverse();
    const fragment = document.createDocumentFragment();
    recent.forEach((row, i) => {
      const tr = document.createElement("tr");
      const tdNum = document.createElement("td");
      tdNum.textContent = data.length - i;
      const tdCompany = document.createElement("td");
      tdCompany.textContent = truncate(row.company || "\u2014", 22);
      tdCompany.title = row.company || "";
      const tdEmail = document.createElement("td");
      tdEmail.textContent = truncate(row.email || "\u2014", 24);
      tdEmail.title = row.email || "";
      tr.append(tdNum, tdCompany, tdEmail);
      fragment.appendChild(tr);
    });
    previewTbody.replaceChildren(fragment);

    if (previewFooterNote) {
      if (data.length > PREVIEW_MAX_ROWS) {
        const strings = getStrings() || {};
        const tpl =
          strings.previewFooterHint || "Showing recent {count} of {total} leads • Full dataset in Excel";
        previewFooterNote.textContent = tpl
          .replace("{count}", String(PREVIEW_MAX_ROWS))
          .replace("{total}", String(data.length));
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
        });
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

  return { updatePreviewFromStorage, renderPreviewTable };
}

