(() => {
  // src/core/dom.js
  var NAMED_HTML_ENTITIES = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
    auml: "ä",
    ouml: "ö",
    uuml: "ü",
    Auml: "Ä",
    Ouml: "Ö",
    Uuml: "Ü",
    szlig: "ß",
    eacute: "é",
    egrave: "è",
    ecirc: "ê",
    aacute: "á",
    agrave: "à",
    acirc: "â",
    ccedil: "ç",
    ndash: "–",
    mdash: "—",
    lsquo: "‘",
    rsquo: "’",
    ldquo: "“",
    rdquo: "”",
    bdquo: "„",
    sbquo: "‚",
    laquo: "«",
    raquo: "»",
    hellip: "…",
    euro: "€",
    copy: "©",
    reg: "®",
    trade: "™",
    bull: "•",
    middot: "·",
    plusmn: "±",
    times: "×",
    divide: "÷",
    commat: "@",
    period: ".",
    sol: "/",
    colon: ":",
    num: "#"
  };
  function decodeHtmlEntities(str) {
    if (!str) return "";
    return String(str).replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]+);/g, (full, entity) => {
      if (entity[0] === "#") {
        const isHex = entity[1] === "x" || entity[1] === "X";
        const code = parseInt(entity.slice(isHex ? 2 : 1), isHex ? 16 : 10);
        return Number.isFinite(code) && code >= 0 && code <= 1114111 ? String.fromCodePoint(code) : full;
      }
      return Object.prototype.hasOwnProperty.call(NAMED_HTML_ENTITIES, entity) ? NAMED_HTML_ENTITIES[entity] : full;
    });
  }

  // src/popup/export.js
  function _decodeEntities(str) {
    return decodeHtmlEntities(str);
  }
  function _splitAddress(raw) {
    const addr = (raw || "").trim();
    const threePartMatch = addr.match(/^(.+?),\s*(?:(?:D|DE|A|AT|CH)[-\s]?)?(\d{4,5}),\s*([^\d,].+)$/i);
    if (threePartMatch) {
      return {
        street: threePartMatch[1].trim(),
        plz: threePartMatch[2],
        city: threePartMatch[3].trim()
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
        city: noComma[3].trim()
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
    const hasStreetMarker = (s) => /\b(str|str\.|straße|strasse|weg|allee|platz|gasse|ring|damm|ufer|chaussee|zeile|hof|markt)\b/i.test(s);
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
  function _cleanPhone(raw) {
    return (raw || "").replace(/^(?:telefon|t[eé]l[eé]phone|tel|fon|phone)\b[.:]*\s*/i, "").replace(/\s*Gratis anrufen!?\s*$/i, "").replace(/\s+/g, " ").trim();
  }
  function _deduplicateData(data) {
    const seenEmails = /* @__PURE__ */ new Set();
    const seenCompanyAddr = /* @__PURE__ */ new Set();
    return data.filter((row) => {
      const company = (row.company || "").trim();
      if (!company) return false;
      const email = (row.email || "").trim().toLowerCase();
      if (email) {
        if (seenEmails.has(email)) return false;
        seenEmails.add(email);
        return true;
      }
      const key = `${company.toLowerCase().replace(/\s+/g, " ")}|${(row.address || "").trim().toLowerCase().replace(/\s+/g, " ")}`;
      if (seenCompanyAddr.has(key)) return false;
      seenCompanyAddr.add(key);
      return true;
    });
  }
  var _exportHeaders = [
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
    "Extracted Date"
  ];
  function _rowToArray(row) {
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
      row.extractedAt || ""
    ];
  }
  function downloadExcel(data) {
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
    XLSX.writeFile(wb, `autoazubi_leads_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.xlsx`);
  }

  // src/popup/export_inject.js
  if (typeof window !== "undefined") {
    window.downloadExcel = downloadExcel;
  }
})();
