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

export function extractEmailFromHtml(rawHtml, currentHost = "") {
  if (!rawHtml) return "";

  let email = "";

  // Strategy 1: href="mailto:..." on .mail anchor
  const mailtoHref =
    rawHtml.match(/class="mail"[^>]*href="mailto:([^"?\s]+)"/i) ||
    rawHtml.match(/href="mailto:([^"?\s]+)"[^>]*class="mail"/i);
  if (mailtoHref) {
    email = mailtoHref[1].trim();
  }

  // Strategy 2: title="..." on .mail anchor
  if (!email) {
    const titleMatch =
      rawHtml.match(/class="mail"[^>]*title="([^"]+@[^"]+)"/i) ||
      rawHtml.match(/title="([^"]+@[^"]+)"[^>]*class="mail"/i);
    if (titleMatch) email = titleMatch[1].trim();
  }

  // Strategy 3: Generic mailto: anywhere
  if (!email) {
    const genericMailto = rawHtml.match(/href=["']?mailto:([^"'?\s>]+)/i);
    if (genericMailto) email = genericMailto[1].trim();
  }

  // Strategy 4: data-email / data-mail attribute (common obfuscation)
  if (!email) {
    const dataEmail =
      rawHtml.match(/data-email="([^"]+)"/i) ||
      rawHtml.match(/data-mail="([^"]+)"/i);
    if (dataEmail) {
      email = dataEmail[1].trim();
      email = email.replace(/###/g, "");
      email = email
        .replace(/\s*(?:\(at\)|\[at\])\s*/gi, "@")
        .replace(/(?:^|\s+)at(?:\s+|$)/gi, "@");
      email = email
        .replace(/\s*(?:\(dot\)|\[dot\])\s*/gi, ".")
        .replace(/(?:^|\s+)dot(?:\s+|$)/gi, ".");
    }
  }

  // Strategy 5: onclick handlers with mailto
  if (!email) {
    const onclickMailto = rawHtml.match(/onclick="[^"]*mailto:([^"'\s?]+)/i);
    if (onclickMailto) email = onclickMailto[1].trim();
  }

  // Strategy 6: HTML entity encoded emails (&#109;&#97;&#105;&#108;&#116;&#111;&#58;)
  if (!email) {
    const entityMatch = rawHtml.match(/href="&#109;&#97;&#105;&#108;&#116;&#111;&#58;([^"]+)"/i);
    if (entityMatch) {
      email = decodeHtmlEntities(entityMatch[1]).trim();
    }
  }

  // Strategy 7: Obfuscated [at] / [AT] / [dot] / [DOT]
  if (!email) {
    const obfuscatedMatch = rawHtml.match(/[\w.\-]+\s*\[(?:at|AT)\]\s*[\w.\-]+\s*\[(?:dot|DOT)\]\s*[\w.\-]+/);
    if (obfuscatedMatch) {
      email = obfuscatedMatch[0]
        .replace(/\s*\[(?:at|AT)\]\s*/g, "@")
        .replace(/\s*\[(?:dot|DOT)\]\s*/g, ".");
    }
  }

  // Strategy 8: (at) / (dot) parentheses
  if (!email) {
    const parenMatch = rawHtml.match(/[\w.\-]+\s*\(at\)\s*[\w.\-]+\s*\(dot\)\s*[\w.\-]+/i);
    if (parenMatch) {
      email = parenMatch[0]
        .replace(/\s*\(at\)\s*/gi, "@")
        .replace(/\s*\(dot\)\s*/gi, ".");
    }
  }

  // Strategy 9: Broad email regex on visible text (last resort)
  if (!email) {
    const cleanHost = (currentHost || "").replace(/^www\./i, "").toLowerCase();
    const visibleText = rawHtml
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<[^>]+>/g, " ");
    const matches =
      visibleText.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9]+(?:[.\-][a-zA-Z0-9]+)*\.[a-zA-Z]{2,}/g) || [];
    for (const m of matches) {
      const candidate = m.trim().toLowerCase();
      if (/\.(png|jpg|jpeg|gif|svg|css|js|woff|ttf|webp|ico)$/i.test(candidate)) continue;
      if (/^(?:noreply|no-reply|mailer-daemon)@/i.test(candidate)) continue;
      const domain = candidate.split("@")[1] || "";
      if (/(?:example\.(?:com|org|net|de)|sentry\.io|wixpress\.com|schema\.org)$/i.test(domain)) continue;
      if (cleanHost && (domain === cleanHost || domain.endsWith("." + cleanHost))) continue;
      email = candidate;
      break;
    }
  }

  if (email && /&#\d+;|&\w+;/.test(email)) {
    email = decodeHtmlEntities(email).trim();
  }

  if (!isValidEmail(email)) {
    email = "";
  }

  return email.toLowerCase();
}

