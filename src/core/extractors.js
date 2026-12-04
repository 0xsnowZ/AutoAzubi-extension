/**
 * extractors.js — JSON-LD & DOM metadata extractors for company name, address, phone, and website.
 */
import { PersistentLRUCache } from "./cache.js";
import { decodeHtmlEntities, parseHtml } from "./dom.js";

export const companyProfileWebsiteCache = new PersistentLRUCache({
  storageKey: "companyProfileWebsiteCache",
  maxEntries: 500,
  positiveTtlMs: 7 * 24 * 60 * 60 * 1000,
  negativeTtlMs: 24 * 60 * 60 * 1000,
});

export function extractCompanyFromDoc(doc) {
  const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
  for (const script of scripts) {
    const rawText = script.textContent || "";
    try {
      const data = JSON.parse(rawText);
      const items = Array.isArray(data) ? data : data["@graph"] || [data];
      for (const item of items) {
        if (item.hiringOrganization && item.hiringOrganization.name) {
          return item.hiringOrganization.name.trim();
        }
        if (item["@type"] === "Organization" && item.name) {
          return item.name.trim();
        }
      }
    } catch {
      const orgMatch = rawText.match(/"hiringOrganization"\s*:\s*\{[^}]*"name"\s*:\s*"([^"]+)"/i);
      if (orgMatch && orgMatch[1]) {
        return orgMatch[1]
          .replace(/\\u[\da-fA-F]{4}/g, (m) => String.fromCharCode(parseInt(m.slice(2), 16)))
          .trim();
      }
    }
  }

  const selectors = [
    ".jp-c-header__corporation-link",
    '[class*="corporation-link"]',
    '[class*="company-name"]',
    '[class*="companyName"]',
    '[class*="employer-name"]',
    '[class*="employerName"]',
    '[class*="employer"]',
    '[class*="corporation"]',
    '[itemprop="name"]',
    '[class*="hiring-organization"]',
    "h2.company-header",
    ".company-header a",
    ".company-header",
    "[data-company]",
    ".listing-company",
    ".job-company",
    ".company a",
    ".company",
  ];
  for (const sel of selectors) {
    const el = doc.querySelector(sel);
    if (el) {
      const text = el.textContent.trim();
      if (text && text.length < 120) return text;
    }
  }

  const titleEl = doc.querySelector("title") || doc.querySelector("h1");
  if (titleEl) {
    const titleText = titleEl.textContent.trim();
    const beiMatch = titleText.match(/\s+bei\s+([^|–—-]+?)(?:\s+in\s+|\s+zu\s+|\s+ab\s+|$)/i);
    if (beiMatch && beiMatch[1] && beiMatch[1].trim().length < 120) {
      return beiMatch[1].trim();
    }
  }

  return "";
}

/**
 * Extracts the apprenticeship or role title from JSON-LD JobPosting, headings, or <title>.
 */
export function extractJobTitleFromDoc(doc, companyName = "") {
  if (!doc) return "";
  const cleanText = (s) => (s || "").replace(/\s+/g, " ").trim();
  const normalizedCompany = cleanText(companyName).toLowerCase();

  const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
  for (const script of scripts) {
    try {
      const data = JSON.parse(script.textContent || "");
      const items = Array.isArray(data) ? data : data["@graph"] || [data];
      for (const item of items) {
        if (item && (item["@type"] === "JobPosting" || item.hiringOrganization)) {
          const t = cleanText(item.title || item.name);
          if (t && t.length <= 140 && t.toLowerCase() !== normalizedCompany) {
            return t;
          }
        }
      }
    } catch {}
  }

  const titleSelectors = [
    '[data-testid*="job-title"]',
    '[class*="job-title"]',
    '[class*="jobTitle"]',
    "h1",
  ];
  for (const sel of titleSelectors) {
    const el = doc.querySelector(sel);
    if (!el) continue;
    let txt = cleanText(el.textContent);
    txt = txt.replace(/\s*[|–—-]\s*(ausbildung\.de|ausbildung|azubi\.de|azubi|aubi-plus\.de).*$/i, "").trim();
    if (txt && txt.length <= 140 && txt.toLowerCase() !== normalizedCompany) {
      return txt;
    }
  }

  const titleTag = doc.querySelector("title");
  if (titleTag) {
    let txt = cleanText(titleTag.textContent)
      .replace(/\s*[|–—-]\s*(ausbildung\.de|ausbildung|azubi\.de|azubi|aubi-plus\.de).*$/i, "")
      .replace(/\s+bei\s+.+$/i, "")
      .trim();
    if (txt && txt.length <= 140 && txt.toLowerCase() !== normalizedCompany) {
      return txt;
    }
  }

  return "";
}

export function extractAddressFromDoc(doc) {
  const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
  for (const script of scripts) {
    const rawText = script.textContent || "";
    try {
      const data = JSON.parse(rawText);
      const items = Array.isArray(data) ? data : data["@graph"] || [data];
      for (const item of items) {
        if (item.jobLocation) {
          const loc = Array.isArray(item.jobLocation) ? item.jobLocation[0] : item.jobLocation;
          if (loc && loc.address) {
            const addr = loc.address;
            if (typeof addr === "string" && addr.trim()) return addr.trim();
            const street = addr.streetAddress || "";
            const postal = addr.postalCode || "";
            const city = addr.addressLocality || "";
            if (street) {
              const extra = [postal, city].filter((p) => p && !street.includes(p));
              return extra.length ? `${street}, ${extra.join(", ")}` : street;
            }
            const parts = [postal, city].filter(Boolean);
            if (parts.length) return parts.join(", ");
          }
          if (loc && loc.name) return loc.name.trim();
        }
        if (item.address) {
          const addr = item.address;
          if (typeof addr === "string" && addr.trim()) return addr.trim();
          const parts = [addr.streetAddress, addr.postalCode, addr.addressLocality].filter(Boolean);
          if (parts.length) return parts.join(", ");
        }
      }
    } catch {
      const street = (rawText.match(/"streetAddress"\s*:\s*"([^"]+)"/) || [])[1] || "";
      const postal = (rawText.match(/"postalCode"\s*:\s*"([^"]+)"/) || [])[1] || "";
      const locality = (rawText.match(/"addressLocality"\s*:\s*"([^"]+)"/) || [])[1] || "";
      if (street || postal || locality) {
        return [street, [postal, locality].filter(Boolean).join(" ")]
          .filter(Boolean)
          .join(", ")
          .replace(/\\u[\da-fA-F]{4}/g, (m) => String.fromCharCode(parseInt(m.slice(2), 16)));
      }
    }
  }

  const locality = doc.querySelector('[itemprop="addressLocality"]');
  const postal = doc.querySelector('[itemprop="postalCode"]');
  const street = doc.querySelector('[itemprop="streetAddress"]');
  if (locality || postal || street) {
    return [street, postal, locality]
      .map((el) => (el ? el.textContent.trim() : ""))
      .filter(Boolean)
      .join(", ");
  }

  const selectors = [
    ".jp-title__address",
    '[class*="job-location"]',
    '[class*="jobLocation"]',
    '[class*="location-text"]',
    '[class*="locationText"]',
    '[class*="standort"]',
    '[class*="arbeitsort"]',
    '[class*="einsatzort"]',
    '[class*="city"]',
    '[class="ort"]',
    '[data-testid*="location"]',
    '[data-testid*="address"]',
  ];
  for (const sel of selectors) {
    const el = doc.querySelector(sel);
    if (el) {
      const text = el.textContent.replace(/📍/g, "").trim();
      if (text && text.length < 100) return text;
    }
  }
  return "";
}

export function normalizePhoneCandidate(raw) {
  if (!raw) return "";
  const candidate = decodeHtmlEntities(String(raw))
    .replace(/^(?:telefon|t[eé]l[eé]phone|tel|fon|phone|mobil|mobile|anrufen)\b[.:]*\s*/i, "")
    .replace(/\s*gratis anrufen!?\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!candidate || /^(?:null|undefined|none|n\/a|-+|k\.?\s*a\.?)$/i.test(candidate)) return "";
  const digits = candidate.replace(/\D/g, "");
  return digits.length >= 6 ? candidate : "";
}

export function extractPhoneFromHtml(html) {
  if (!html) return "";
  for (const m of html.matchAll(/href=["']tel:([^"'?<>]+)/gi)) {
    const cleaned = normalizePhoneCandidate(m[1]);
    if (cleaned) return cleaned;
  }
  return "";
}

const IGNORED_COMPANY_DOMAINS = [
  "facebook.com", "instagram.com", "linkedin.com", "xing.com", "xing.de",
  "twitter.com", "x.com", "youtube.com", "tiktok.com", "pinterest.com", "vimeo.com",
  "google.com", "google.de", "goo.gl", "maps.app.goo.gl", "apple.com", "kununu.com", "glassdoor.de", "glassdoor.com",
  "play.google.com", "apps.apple.com", "whatsapp.com", "t.me",
  "bit.ly", "lnkd.in", "t.co",
  "cookiebot.com", "usercentrics.eu", "consentmanager.net", "onetrust.com",
  "trustpilot.com", "provenexpert.com", "fonts.googleapis.com", "w3.org", "schema.org", "creativecommons.org",
  "arbeitsagentur.de", "ausbildung.de", "aubi-plus.de", "azubi.de", "meinpraktikum.de",
  "praktikum.de", "praktikum.info", "azubiyo.de", "schuelerkarriere.de", "einstieg.com",
  "planet-beruf.de", "jobware.de", "kimeta.de", "monster.de", "heyjobs.co",
  "dasoertliche.de", "stepstone.de", "indeed.com", "indeed.de", "stellenanzeigen.de",
  "talent.com", "jooble.org", "adzuna.de",
];

function normalizeCandidateUrl(urlStr) {
  if (!urlStr || typeof urlStr !== "string") return "";
  let trimmed = decodeHtmlEntities(urlStr).trim();
  const openCount = (trimmed.match(/\(/g) || []).length;
  const closeCount = (trimmed.match(/\)/g) || []).length;
  if (closeCount > openCount) {
    trimmed = trimmed.replace(/\)+$/, "");
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = "https://" + trimmed.replace(/^\/\//, "");
  }
  return trimmed;
}

export function isValidCompanyUrl(urlStr, currentHost = "") {
  try {
    const normalized = normalizeCandidateUrl(urlStr);
    const parsed = new URL(normalized);
    if (!["http:", "https:"].includes(parsed.protocol)) return false;
    const host = parsed.hostname.toLowerCase();
    const cleanHost = (currentHost || "").replace(/^www\./i, "").toLowerCase();
    if (cleanHost && (host === cleanHost || host.endsWith("." + cleanHost))) return false;
    if (IGNORED_COMPANY_DOMAINS.some((d) => host === d || host.endsWith("." + d))) return false;
    if (/(?:hinweisdsgvo|datenschutz|privacy-policy|cookie-richtlinie)/i.test(parsed.pathname || "")) return false;
    return true;
  } catch {
    return false;
  }
}

export function cleanCompanyUrl(urlStr) {
  try {
    const normalized = normalizeCandidateUrl(urlStr);
    const parsed = new URL(normalized);
    [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "ref",
      "fbclid",
      "gclid",
      "yclid",
      "mc_cid",
      "mc_eid",
    ].forEach((p) => parsed.searchParams.delete(p));
    const search = parsed.search || "";
    return parsed.origin + (parsed.pathname === "/" && !search ? "" : parsed.pathname + search);
  } catch {
    return urlStr;
  }
}

export function extractWebsiteFromDoc(doc, currentHost = "") {
  if (!doc) return "";

  const isAllowed = (urlStr) => isValidCompanyUrl(urlStr, currentHost);
  const cleanUrl = cleanCompanyUrl;

  const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
  for (const script of scripts) {
    try {
      const data = JSON.parse(script.textContent);
      const items = Array.isArray(data) ? data : data["@graph"] || [data];
      for (const item of items) {
        const org =
          item.hiringOrganization ||
          (typeof item["@type"] === "string" &&
          /Organization|Corporation|Company|School|Hospital|EducationalOrganization|LocalBusiness/i.test(item["@type"])
            ? item
            : null);
        if (org) {
          const candidate = org.sameAs || org.url;
          if (candidate && typeof candidate === "string" && isAllowed(candidate)) {
            return cleanUrl(candidate);
          }
          if (Array.isArray(candidate)) {
            const valid = candidate.find((u) => typeof u === "string" && isAllowed(u));
            if (valid) return cleanUrl(valid);
          }
        }
      }
    } catch {}
  }

  const anchors = Array.from(doc.querySelectorAll("a[href^='http']"));
  for (const a of anchors) {
    const text = (a.textContent || "").toLowerCase().trim();
    const aria = (a.getAttribute("aria-label") || "").toLowerCase();
    const href = a.getAttribute("href") || "";
    const isWebsiteLabel =
      /^(zur\s+)?(unternehmens[- ]?)?web(seite|site)|homepage|internetauftritt|firmen[- ]?website$/i.test(text) ||
      text.includes("zur website") ||
      text.includes("zur webseite") ||
      text.includes("unternehmens-website") ||
      text.includes("unternehmenswebsite") ||
      text.includes("arbeitgeber-website") ||
      text.includes("website ansehen") ||
      text.includes("webseite ansehen") ||
      text.includes("homepage ansehen") ||
      aria.includes("website") ||
      aria.includes("webseite") ||
      aria.includes("homepage");

    if (isWebsiteLabel && isAllowed(href)) {
      return cleanUrl(href);
    }
  }

  const classSelectors = [
    'a[data-qa*="website"]',
    'a[data-test*="website"]',
    'a[data-testid*="website"]',
    'a[class*="company-website"]',
    'a[class*="companyWebsite"]',
    'a[class*="employer-website"]',
    'a[class*="employerWebsite"]',
    'a[class*="corporation-website"]',
  ];
  for (const sel of classSelectors) {
    const el = doc.querySelector(sel);
    if (el) {
      const href = el.getAttribute("href") || "";
      if (isAllowed(href)) return cleanUrl(href);
    }
  }

  const containerSelectors = [
    ".company-profile",
    ".company-info",
    ".employer-info",
    ".jp-c-header__corporation",
    '[class*="company-card"]',
    '[class*="employer-card"]',
    '[class*="company-header"]',
    '[class*="company-sidebar"]',
    '[class*="company"]',
  ];
  for (const cSel of containerSelectors) {
    const container = doc.querySelector(cSel);
    if (container) {
      const extLinks = container.querySelectorAll("a[href^='http']");
      for (const a of extLinks) {
        const href = a.getAttribute("href") || "";
        if (isAllowed(href)) return cleanUrl(href);
      }
    }
  }

  for (const a of anchors) {
    if (typeof a.closest === "function" && a.closest("header, nav, footer")) continue;
    const href = a.getAttribute("href") || "";
    const text = (a.textContent || "").toLowerCase();
    if (/(?:hinweisdsgvo|datenschutz|privacy-policy|cookie-richtlinie)/i.test(href) || /datenschutz|privacy/i.test(text)) {
      continue;
    }
    if (isAllowed(href)) return cleanUrl(href);
  }

  return "";
}

export async function resolveCompanyWebsite(doc, currentHost = "") {
  if (!doc) return "";

  let website = extractWebsiteFromDoc(doc, currentHost);
  if (website) return website;

  try {
    let profileHref = "";

    if (currentHost.includes("aubi-plus.de")) {
      const pLinks = Array.from(
        doc.querySelectorAll('a[href*="/premium/"], a[href*="/betrieb/"], a[href*="/unternehmen/"], a[href*="/institution/"]')
      );
      for (const a of pLinks) {
        const h = a.getAttribute("href") || "";
        if (!h.includes("/alle") && h !== "/unternehmen/" && h !== "/premium/") {
          profileHref = h;
          break;
        }
      }
    } else if (currentHost.includes("azubi.de")) {
      const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
      for (const s of scripts) {
        try {
          const d = JSON.parse(s.textContent);
          const items = Array.isArray(d) ? d : d["@graph"] || [d];
          for (const item of items) {
            const orgUrl = item.hiringOrganization && (item.hiringOrganization.url || item.hiringOrganization.sameAs);
            if (orgUrl && orgUrl.includes("/unternehmen/") && !orgUrl.includes("/alle")) {
              profileHref = orgUrl;
              break;
            }
          }
        } catch {}
        if (profileHref) break;
      }
      if (!profileHref) {
        const pLinks = Array.from(doc.querySelectorAll('a[href*="/unternehmen/"]'));
        for (const a of pLinks) {
          const h = a.getAttribute("href") || "";
          if (!h.includes("/alle") && h !== "/unternehmen/") {
            profileHref = h;
            break;
          }
        }
      }
    } else if (currentHost.includes("ausbildung.de")) {
      const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
      for (const s of scripts) {
        try {
          const d = JSON.parse(s.textContent);
          const items = Array.isArray(d) ? d : d["@graph"] || [d];
          for (const item of items) {
            if (item.url && typeof item.url === "string" && item.url.includes("/unternehmen/") && !item.url.includes("/alle")) {
              profileHref = item.url;
              break;
            }
          }
        } catch {}
        if (profileHref) break;
      }

      if (!profileHref) {
        const pLinks = Array.from(doc.querySelectorAll('a[href*="/unternehmen/"], a[href*="/arbeitgeber/"]'));
        for (const a of pLinks) {
          const h = a.getAttribute("href") || "";
          if (
            !h.includes("/unternehmen/alle") &&
            !h.includes("/duales-studium/unternehmen") &&
            h !== "/unternehmen/" &&
            h !== "/unternehmen"
          ) {
            profileHref = h;
            break;
          }
        }
      }

      if (profileHref) {
        profileHref = profileHref.split("?")[0].replace(/\/(stellen|bewertungen|lebenslauf|kontakt)\/.*$/, "/");
      }
    }

    if (!profileHref) return "";

    let profileUrl = profileHref;
    if (!profileUrl.startsWith("http")) {
      const cleanHost = currentHost.replace(/^www\./, "");
      profileUrl = `https://www.${cleanHost}${profileHref.startsWith("/") ? "" : "/"}${profileHref}`;
    }

    const cachedProfileWebsite = await companyProfileWebsiteCache.getAsync(profileUrl);
    if (cachedProfileWebsite !== undefined) {
      return cachedProfileWebsite;
    }

    console.log(`[DeepLookup] Checking portal company profile for website: ${profileUrl}`);
    const resp = await chrome.runtime.sendMessage({
      action: "fetch_text",
      url: profileUrl,
    });

    if (resp && resp.success && resp.text) {
      const profileDoc = parseHtml(resp.text);
      website = extractWebsiteFromDoc(profileDoc, currentHost);
      await companyProfileWebsiteCache.setAsync(profileUrl, website || "");
      if (website) {
        console.log(`[DeepLookup] ✓ Discovered company website from profile: ${website}`);
      }
      return website;
    }
  } catch (e) {
    console.warn("[DeepLookup] Error resolving company profile website:", e);
  }

  return "";
}

