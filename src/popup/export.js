import { decodeHtmlEntities } from "../core/dom.js";
import { EMAIL_VALIDATION_REGEX } from "../core/email.js";

export function _decodeEntities(str) {
  return decodeHtmlEntities(str);
}

export function _splitAddress(raw) {
  const addr = (raw || "").trim();
  const threePartMatch = addr.match(/^(.+?),\s*(?:(?:D|DE|A|AT|CH)[-\s]?)?(\d{4,5}),\s*([^\d,].+)$/i);
  if (threePartMatch) {
    return {
      street: threePartMatch[1].trim(),
      plz: threePartMatch[2],
      city: threePartMatch[3].trim(),
    };
  }
  const match = addr.match(/^(.+?),\s*(?:(?:D|DE|A|AT|CH)[-\s]?)?(\d{4,5})\s+([^\d,].+)$/i);
  if (match) {
    return { street: match[1].trim(), plz: match[2], city: match[3].trim() };
  }
  const noComma = addr.match(/^(.+?)\s+(?:(?:D|DE|A|AT|CH)[-\s]?)?(\d{4,5})\s+([^\d,].+)$/i);
  if (noComma) {
    return {
      street: noComma[1].trim(),
      plz: noComma[2],
      city: noComma[3].trim(),
    };
  }
  const plzOnly = addr.match(/^(?:(?:D|DE|A|AT|CH)[-\s]?)?(\d{4,5})(?:,\s*|\s+)([^\d,].+)$/i);
  if (plzOnly) {
    return { street: "", plz: plzOnly[1], city: plzOnly[2].trim() };
  }
  const trailingPlz = addr.match(/^(.+?),\s*(?:(?:D|DE|A|AT|CH)[-\s]?)?(\d{4,5})$/i);
  if (trailingPlz) {
    return { street: trailingPlz[1].trim(), plz: trailingPlz[2], city: "" };
  }
  const hasStreetMarker = (s) =>
    /\b(str|str\.|straße|strasse|weg|allee|platz|gasse|ring|damm|ufer|chaussee|zeile|hof|markt)\b/i.test(s);
  const commaTwoParts = addr.match(/^(.+?),\s*([^\d,]{2,})$/);
  if (commaTwoParts) {
    const left = commaTwoParts[1].trim();
    const right = commaTwoParts[2].trim();
    if ((hasStreetMarker(left) || /\d/.test(left)) && !/\b(remote|deutschlandweit|bundesweit|homeoffice)\b/i.test(right)) {
      return { street: left, plz: "", city: right };
    }
  }
  const isSpecialLocation = /\b(remote|deutschlandweit|bundesweit|homeoffice|standort|nach vereinbarung)\b|\//i.test(
    addr
  );
  if (!/\d/.test(addr) && !hasStreetMarker(addr) && !isSpecialLocation && addr.length > 0) {
    return { street: "", plz: "", city: addr };
  }
  return { street: addr, plz: "", city: "" };
}

export function _cleanPhone(raw) {
  return (raw || "")
    .replace(/^(?:telefon|t[eé]l[eé]phone|tel|fon|phone)\b[.:]*\s*/i, "")
    .replace(/\s*Gratis anrufen!?\s*$/i, "")
    .replace(/\s+/g, " ")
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
  "Job Title",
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
    _decodeEntities(row.jobTitle || ""),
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
  XLSX.utils.book_append_sheet(wb, ws, "AutoAzubi Leads");

  XLSX.writeFile(wb, `autoazubi_leads_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

