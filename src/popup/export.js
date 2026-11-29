import { decodeHtmlEntities } from "../core/dom.js";
import { EMAIL_VALIDATION_REGEX } from "../core/email.js";

export function _decodeEntities(str) {
  return decodeHtmlEntities(str);
}

export function _splitAddress(raw) {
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
  const hasStreetMarker = /\b(str|str\.|straße|strasse|weg|allee|platz|gasse|ring|damm|ufer|chaussee|zeile|hof|markt)\b/i.test(
    addr
  );
  const isSpecialLocation = /\b(remote|deutschlandweit|bundesweit|homeoffice|standort|nach vereinbarung)\b|\//i.test(
    addr
  );
  if (!/\d/.test(addr) && !hasStreetMarker && !isSpecialLocation && addr.length > 0) {
    return { street: "", plz: "", city: addr };
  }
  return { street: addr, plz: "", city: "" };
}

export function _cleanPhone(raw) {
  return (raw || "")
    .replace(/^Tel\.\s*/i, "")
    .replace(/\s*Gratis anrufen!?\s*$/i, "")
    .trim();
}

export function _deduplicateData(data) {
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
    const key = `${company.toLowerCase().replace(/\s+/g, " ")}|${(row.address || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ")}`;
    if (seenCompanyAddr.has(key)) return false;
    seenCompanyAddr.add(key);
    return true;
  });
}

export const _exportHeaders = [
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

export function _rowToArray(row) {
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

export function _extractUniqueEmails(data) {
  const emails = new Set();
  (data || []).forEach((row) => {
    const raw = (row.email || "").trim().toLowerCase();
    if (raw && EMAIL_VALIDATION_REGEX.test(raw)) {
      emails.add(raw);
    }
  });
  return Array.from(emails);
}

export function copyEmailsToClipboard(data) {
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

export function _sanitizeCsvCell(val) {
  let str = String(val === null || val === undefined ? "" : val);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return str;
}

export function downloadCSV(data) {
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

export function downloadExcel(data) {
  if (typeof XLSX === "undefined") {
    console.error("SheetJS not loaded — cannot export Excel.");
    return;
  }
  data = _deduplicateData(data);
  const dataRows = data.map(_rowToArray);
  const rows = [_exportHeaders, ...dataRows];

  const ws = XLSX.utils.aoa_to_sheet(rows);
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

  XLSX.writeFile(wb, `autoazubi_leads_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

