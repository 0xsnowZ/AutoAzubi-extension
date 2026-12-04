/**
 * email.js — Email validation, deduplication, and 9-strategy HTML extractor.
 */
import { decodeHtmlEntities } from "./dom.js";

export const EMAIL_VALIDATION_REGEX =
  /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9]+(?:[.\-][a-zA-Z0-9]+)*\.[a-zA-Z]{2,}$/;

export function isValidEmail(email) {
  return Boolean(email && EMAIL_VALIDATION_REGEX.test(email));
}

export function isDuplicateEmail(data, email) {
  if (!email || !data) return false;
  const normalized = String(email).trim().toLowerCase();
  if (data instanceof Set) {
    return data.has(normalized);
  }
  if (Array.isArray(data)) {
    if (data.length === 0) return false;
    return data.some((d) => d && d.email && String(d.email).trim().toLowerCase() === normalized);
  }
  return false;
}

export const EMAIL_SCORE_TIERS = {
  AUSBILDUNG: 400,
  HR_CAREERS: 300,
  SPECIFIC: 200,
  GENERIC: 100,
  ADMIN_LEGAL: 25,
};

/**
 * Score candidate emails so Ausbildung/HR/recruiting inboxes outrank info@ and datenschutz@.
 */
export function scoreEmailPriority(email) {
  if (!email) return 0;
  const local = String(email).trim().toLowerCase().split("@")[0] || "";
  if (/(?:^|[._\-])(ausbildung|azubi|berufsausbildung|lehre|duales[._\-]?studium|nachwuchs)/i.test(local)) {
    return EMAIL_SCORE_TIERS.AUSBILDUNG;
  }
  if (
    /(?:^|[._\-])(bewerbung|bewerbungen|karriere|career|careers|jobs|job|recruiting|recruitment|personal|personalabteilung|hr|talent|praktikum|human[._\-]?resources)/i.test(
      local
    )
  ) {
    return EMAIL_SCORE_TIERS.HR_CAREERS;
  }
  if (/^(?:datenschutz|privacy|dsb|gdpr|impressum|imprint|legal|recht|webmaster|admin|hostmaster|postmaster|abuse|billing|buchhaltung|rechnung)$/i.test(local)) {
    return EMAIL_SCORE_TIERS.ADMIN_LEGAL;
  }
  if (/^(?:info|kontakt|contact|hello|hallo|hi|mail|office|empfang|post|general|anfrage|service|willkommen)$/i.test(local)) {
    return EMAIL_SCORE_TIERS.GENERIC;
  }
  return EMAIL_SCORE_TIERS.SPECIFIC;
}

/**
 * Select highest-priority email from an array of candidate objects/strings.
 * Each item can be a string or `{ email, bonus }`.
 */
export function selectBestEmail(candidates) {
  let bestEmail = "";
  let bestScore = -1;
  for (const item of candidates || []) {
    const email = typeof item === "string" ? item : item?.email || "";
    const bonus = typeof item === "string" ? 0 : item?.bonus || 0;
    const normalized = email.trim().toLowerCase();
    if (!normalized || !isValidEmail(normalized)) continue;
    const totalScore = scoreEmailPriority(normalized) + bonus;
    if (totalScore > bestScore) {
      bestScore = totalScore;
      bestEmail = normalized;
    }
  }
  return bestEmail;
}

const PORTAL_NOISE_DOMAINS = [
  "arbeitsagentur.de",
  "ausbildung.de",
  "aubi-plus.de",
  "azubi.de",
  "dasoertliche.de",
  "meinpraktikum.de",
];

function normalizeAndFilterCandidate(rawCandidate, currentHost = "") {
  if (!rawCandidate) return "";
  let email = rawCandidate.trim();
  if (/%[0-9a-f]{2}/i.test(email)) {
    try {
      email = decodeURIComponent(email);
    } catch {
      // Keep original if percent sequence is malformed
    }
  }
  if (/&#x?[0-9a-f]+;|&\w+;/i.test(email)) {
    email = decodeHtmlEntities(email).trim();
  }
  email = email.replace(/&commat;|&#64;|&#x40;/gi, "@").trim().toLowerCase();
  if (!isValidEmail(email)) return "";
  if (/\.(png|jpg|jpeg|gif|svg|css|js|woff|ttf|webp|ico)$/i.test(email)) return "";
  if (/^(?:noreply|no-reply|mailer-daemon)@/i.test(email)) return "";
  const domain = email.split("@")[1] || "";
  if (/(?:example\.(?:com|org|net|de)|sentry\.io|wixpress\.com|schema\.org)$/i.test(domain)) return "";
  if (PORTAL_NOISE_DOMAINS.some((d) => domain === d || domain.endsWith("." + d))) return "";
  const cleanHost = (currentHost || "").replace(/^www\./i, "").toLowerCase();
  if (cleanHost && (domain === cleanHost || domain.endsWith("." + cleanHost))) return "";
  return email;
}

function cleanObfuscatedDataAttr(raw) {
  return raw
    .trim()
    .replace(/###/g, "")
    .replace(/\s*(?:\((?:at|ät)\)|\[(?:at|ät)\])\s*/gi, "@")
    .replace(/(?:^|\s+)at(?:\s+|$)/gi, "@")
    .replace(/\s*(?:\(dot\)|\[dot\])\s*/gi, ".")
    .replace(/(?:^|\s+)dot(?:\s+|$)/gi, ".");
}

function decodeCloudflareEmail(hex) {
  if (!hex || hex.length < 4 || !/^[0-9a-f]+$/i.test(hex)) return "";
  const key = parseInt(hex.slice(0, 2), 16);
  let decoded = "";
  for (let i = 2; i < hex.length; i += 2) {
    decoded += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key);
  }
  return decoded;
}

export function extractEmailFromHtml(rawHtml, currentHost = "") {
  if (!rawHtml) return "";

  const candidates = [];
  const pushCandidate = (raw, bonus = 0) => {
    const clean = normalizeAndFilterCandidate(raw, currentHost);
    if (clean) candidates.push({ email: clean, bonus });
  };

  // Strategy 0: JSON-LD script blocks & Cloudflare email protection before <script> stripping
  for (const m of rawHtml.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    const jsonText = m[1] || "";
    for (const em of jsonText.matchAll(/"email"\s*:\s*"([^"]+)"/gi)) {
      pushCandidate(em[1].replace(/^mailto:/i, ""), 12);
    }
  }
  for (const m of rawHtml.matchAll(/data-cfemail=["']([0-9a-f]+)["']/gi)) {
    pushCandidate(decodeCloudflareEmail(m[1]), 12);
  }

  // Strategy 1 & 2: Explicit .mail anchor href / title
  const mailClassMatches = [
    ...rawHtml.matchAll(/class="mail"[^>]*href="mailto:([^"?\s]+)"/gi),
    ...rawHtml.matchAll(/href="mailto:([^"?\s]+)"[^>]*class="mail"/gi),
    ...rawHtml.matchAll(/class="mail"[^>]*title="([^"]+@[^"]+)"/gi),
    ...rawHtml.matchAll(/title="([^"]+@[^"]+)"[^>]*class="mail"/gi),
  ];
  for (const m of mailClassMatches) pushCandidate(m[1], 15);

  // Strategy 3: All generic mailto: links (supports %40 URL encoding)
  for (const m of rawHtml.matchAll(/href=["']?mailto:([^"'?\s>]+)/gi)) {
    pushCandidate(m[1], 10);
  }

  // Strategy 4: data-email / data-mail attributes
  for (const m of rawHtml.matchAll(/data-(?:email|mail)="([^"]+)"/gi)) {
    pushCandidate(cleanObfuscatedDataAttr(m[1]), 10);
  }

  // Strategy 5: onclick handlers with mailto
  for (const m of rawHtml.matchAll(/onclick="[^"]*mailto:([^"'\s?]+)/gi)) {
    pushCandidate(m[1], 10);
  }

  // Strategy 6: HTML entity encoded mailto:
  for (const m of rawHtml.matchAll(/href="&#109;&#97;&#105;&#108;&#116;&#111;&#58;([^"]+)"/gi)) {
    pushCandidate(decodeHtmlEntities(m[1]), 10);
  }

  // Strategy 7: Obfuscated [at] / [ät] / [dot] (supports multi-dot domains)
  for (const m of rawHtml.matchAll(/[\w.\-]+\s*\[(?:at|AT|ät|ÄT)\]\s*[\w.\-]+(?:\s*\[(?:dot|DOT)\]\s*[\w.\-]+)+/g)) {
    pushCandidate(
      m[0].replace(/\s*\[(?:at|AT|ät|ÄT)\]\s*/g, "@").replace(/\s*\[(?:dot|DOT)\]\s*/g, "."),
      5
    );
  }

  // Strategy 8: (at) / (ät) / (dot) parentheses
  for (const m of rawHtml.matchAll(/[\w.\-]+\s*\((?:at|ät)\)\s*[\w.\-]+(?:\s*\(dot\)\s*[\w.\-]+)+/gi)) {
    pushCandidate(
      m[0].replace(/\s*\((?:at|ät)\)\s*/gi, "@").replace(/\s*\(dot\)\s*/gi, "."),
      5
    );
  }

  // Strategy 9: Broad email regex on visible text (decode @ entities like &#64;/&commat; first)
  const visibleText = rawHtml
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&commat;|&#0*64;|&#x0*40;/gi, "@")
    .replace(/&period;|&#0*46;|&#x0*2e;/gi, ".");
  const textMatches =
    visibleText.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9]+(?:[.\-][a-zA-Z0-9]+)*\.[a-zA-Z]{2,}/g) || [];
  for (const m of textMatches) {
    pushCandidate(m, 0);
  }

  return selectBestEmail(candidates);
}

