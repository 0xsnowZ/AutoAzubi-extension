/**
 * popup_csv.js — CSV & Excel export logic for AutoAzubi popup
 * Loaded before popup.js. Exposes: window.downloadCSV(data), window.downloadExcel(data)
 */

// ── Shared Helpers ──────────────────────────────────────────────────────────────

// Reusable element or fallback for decoding HTML entities
var _exportDecodeEl = (typeof window !== "undefined" && window._exportDecodeEl) || (typeof document !== "undefined" ? document.createElement("textarea") : null);
if (typeof window !== "undefined") window._exportDecodeEl = _exportDecodeEl;
function _decodeEntities(str) {
  if (!str) return "";
  if (typeof decodeHtmlEntities === "function") {
    return decodeHtmlEntities(str);
  }
  if (_exportDecodeEl) {
    _exportDecodeEl.innerHTML = str;
    return _exportDecodeEl.value;
  }
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#039;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&auml;/g, "ä")
    .replace(/&ouml;/g, "ö")
    .replace(/&uuml;/g, "ü")
    .replace(/&Auml;/g, "Ä")
    .replace(/&Ouml;/g, "Ö")
    .replace(/&Uuml;/g, "Ü")
    .replace(/&szlig;/g, "ß")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));
}

function _splitAddress(raw) {
  const addr = (raw || "").trim();
  const threePartMatch = addr.match(/^(.+?),\s*(\d{5}),\s*(.+)$/);
  if (threePartMatch) {
    return {
      street: threePartMatch[1].trim(),
      plz: threePartMatch[2],
      city: threePartMatch[3].trim(),
    };
  }
  const match = addr.match(/^(.+?),\s*(\d{5})\s+(.+)$/);
  if (match) {
    return { street: match[1].trim(), plz: match[2], city: match[3].trim() };
  }
  const noComma = addr.match(/^(.+?)\s+(\d{5})\s+(.+)$/);
  if (noComma) {
    return {
      street: noComma[1].trim(),
      plz: noComma[2],
      city: noComma[3].trim(),
    };
  }
  const plzOnly = addr.match(/^(\d{5})\s+(.+)$/);
  if (plzOnly) {
    return { street: "", plz: plzOnly[1], city: plzOnly[2].trim() };
  }
  // Single city fallback: no digits, no common street markers, not a remote/region keyword
  const hasStreetMarker = /\b(str|str\.|straße|strasse|weg|allee|platz|gasse|ring|damm|ufer|chaussee|zeile|hof|markt)\b/i.test(addr);
  const isSpecialLocation = /\b(remote|deutschlandweit|bundesweit|homeoffice|standort|nach vereinbarung)\b|\//i.test(addr);
  if (!/\d/.test(addr) && !hasStreetMarker && !isSpecialLocation && addr.length > 0) {
    return { street: "", plz: "", city: addr };
  }
  return { street: addr, plz: "", city: "" };
}

function _cleanPhone(raw) {
  return (raw || "")
    .replace(/^Tel\.\s*/i, "")
    .replace(/\s*Gratis anrufen!?\s*$/i, "")
    .trim();
}

function _deduplicateData(data) {
  const seenEmails = new Set();
  const seenCompanyAddr = new Set();
  return data.filter((row) => {
    const company = (row.company || "").trim();
    if (!company) return false;

    const email = (row.email || "").trim().toLowerCase();
    if (email) {
      if (seenEmails.has(email)) return false;
      seenEmails.add(email);
      return true;
    }
    const key = `${company.toLowerCase().replace(/\s+/g, ' ')}|${(row.address || "").trim().toLowerCase().replace(/\s+/g, ' ')}`;
    if (seenCompanyAddr.has(key)) return false;
    seenCompanyAddr.add(key);
    return true;
  });
}

var _exportHeaders = [
  "Company Name",
  "Email",
  "Street",
  "PLZ",
  "City",
  "Contact Person",
  "Website",
  "Telephone",
  "Source Portal",
  "Extracted Date",
];

function _rowToArray(row) {
  const contact = _decodeEntities(row.contact || "");
  const addr = _splitAddress(_decodeEntities(row.address || ""));
  return [
    _decodeEntities(row.company || ""),
    row.email || "",
    addr.street,
    addr.plz,
    addr.city,
    contact,
    row.website || row.link || "",
    _cleanPhone(row.phone),
    row.source || "",
    row.extractedAt || "",
  ];
}

// ── Clipboard & CSV Exports ──────────────────────────────────────────────────────

/**
 * Extract unique, valid email addresses from scraped lead objects.
 * @param {Array<Object>} data - Array of scraped lead objects
 * @returns {Array<string>} Array of unique email addresses
 */
function _extractUniqueEmails(data) {
  const emailRe = typeof EMAIL_VALIDATION_REGEX !== "undefined"
    ? EMAIL_VALIDATION_REGEX
    : /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9]+(?:[.\-][a-zA-Z0-9]+)*\.[a-zA-Z]{2,}$/;
  const emails = new Set();
  (data || []).forEach((row) => {
    const raw = (row.email || "").trim().toLowerCase();
    if (raw && emailRe.test(raw)) {
      emails.add(raw);
    }
  });
  return Array.from(emails);
}

/**
 * Copy all unique scraped emails to the clipboard formatted as comma-separated list.
 * e.g., "email1@corp.de, email2@corp.de"
 * @param {Array<Object>} data - Array of scraped lead objects
 * @returns {Promise<{ success: boolean, count: number, text: string }>}
 */
function copyEmailsToClipboard(data) {
  const uniqueEmails = _extractUniqueEmails(data);
  if (uniqueEmails.length === 0) {
    return Promise.resolve({ success: false, count: 0, text: "" });
  }

  const formatted = uniqueEmails.join(", ");
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(formatted).then(() => ({
        success: true,
        count: uniqueEmails.length,
        text: formatted,
      }));
    } else if (typeof document !== "undefined") {
      const textarea = document.createElement("textarea");
      textarea.value = formatted;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      return Promise.resolve({ success: true, count: uniqueEmails.length, text: formatted });
    }
    return Promise.resolve({ success: false, count: uniqueEmails.length, text: formatted, error: "No clipboard API" });
  } catch (err) {
    console.error("Failed to copy emails to clipboard:", err);
    return Promise.resolve({ success: false, count: uniqueEmails.length, text: formatted, error: err });
  }
}

/**
 * Sanitize a CSV cell to prevent CSV Formula Injection (CWE-1236).
 * Formulas starting with =, +, -, @, \t, or \r are prefixed with an apostrophe.
 * @param {*} val - Cell value
 * @returns {string} - Sanitized string
 */
function _sanitizeCsvCell(val) {
  let str = String(val === null || val === undefined ? "" : val);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return str;
}

/**
 * Download scraped data as a clean UTF-8 CSV file with BOM for Excel compatibility.
 * @param {Array<Object>} data - Array of scraped lead objects
 */
function downloadCSV(data) {
  data = _deduplicateData(data);
  const rows = [_exportHeaders, ...data.map(_rowToArray)];

  const csvContent = rows
    .map((r, rowIndex) =>
      r
        .map((cell) => {
          let str = rowIndex > 0 ? _sanitizeCsvCell(cell) : String(cell || "");
          str = str.replace(/"/g, '""');
          return `"${str}"`;
        })
        .join(",")
    )
    .join("\r\n");

  const blob = new Blob(["\uFEFF" + csvContent], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `autoazubi_leads_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ── Excel Export ─────────────────────────────────────────────────────────────────

/**
 * Download scraped data as a properly formatted .xlsx file using SheetJS.
 * Handles German umlauts correctly — no encoding issues in Excel.
 * @param {Array<Object>} data - Array of scraped lead objects
 */
function downloadExcel(data) {
  if (typeof XLSX === "undefined") {
    console.error("SheetJS not loaded — cannot export Excel.");
    return;
  }
  data = _deduplicateData(data);
  const dataRows = data.map(_rowToArray);
  const rows = [_exportHeaders, ...dataRows];

  const ws = XLSX.utils.aoa_to_sheet(rows);

  // Auto-size columns based on precomputed rows (avoids redundant O(M * N) row parsing)
  ws["!cols"] = _exportHeaders.map((h, colIdx) => {
    let maxLen = h.length;
    for (let r = 0; r < dataRows.length; r++) {
      const cellLen = String(dataRows[r][colIdx] || "").length;
      if (cellLen > maxLen) maxLen = cellLen;
    }
    return { wch: Math.min(maxLen + 2, 40) };
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Leads");

  XLSX.writeFile(
    wb,
    `autoazubi_leads_${new Date().toISOString().slice(0, 10)}.xlsx`,
  );
}

// Expose on window if in browser environment
if (typeof window !== "undefined") {
  window._decodeEntities = _decodeEntities;
  window._sanitizeCsvCell = _sanitizeCsvCell;
  window.downloadCSV = downloadCSV;
  window.downloadExcel = downloadExcel;
  window.copyEmailsToClipboard = copyEmailsToClipboard;
}

// Expose on module.exports for Node unit tests
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    _decodeEntities,
    _splitAddress,
    _cleanPhone,
    _deduplicateData,
    _rowToArray,
    _extractUniqueEmails,
    _exportHeaders,
    _sanitizeCsvCell,
    downloadCSV,
    downloadExcel,
    copyEmailsToClipboard,
  };
}


