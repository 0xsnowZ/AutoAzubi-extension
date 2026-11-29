/**
 * security.js — URL allowlist, SSRF host filtering, and redirect-safe fetch utilities.
 */

export const ALLOWED_DOMAINS = [
  "dasoertliche.de",
  "arbeitsagentur.de",
  "ausbildung.de",
  "aubi-plus.de",
  "azubi.de",
];

export function isUrlAllowed(url) {
  try {
    const parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) return false;
    return ALLOWED_DOMAINS.some((d) => parsed.hostname === d || parsed.hostname.endsWith("." + d));
  } catch {
    return false;
  }
}

export function isForbiddenIpv4(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a >= 224) return true;
  return false;
}

export function extractMappedIpv4(host) {
  const mappedPrefix = /^(?:::|(?:0+:){1,5}:?)ffff:/i;
  const dottedMatch = host.match(new RegExp(mappedPrefix.source + "(\\d+\\.\\d+\\.\\d+\\.\\d+)$", "i"));
  if (dottedMatch) return dottedMatch[1];
  const hexMatch = host.match(new RegExp(mappedPrefix.source + "([0-9a-f]{1,4}):([0-9a-f]{1,4})$", "i"));
  if (hexMatch) {
    const hi = parseInt(hexMatch[1], 16);
    const lo = parseInt(hexMatch[2], 16);
    return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
  }
  return null;
}

export function isForbiddenHost(hostname) {
  if (!hostname) return true;
  const host = hostname.replace(/^\[|\]$/g, "").split("%")[0].toLowerCase().trim();
  if (!host) return true;
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }
  if (/^(?:\d+|0x[0-9a-f]+)$/i.test(host)) return true;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    return isForbiddenIpv4(host);
  }
  const mappedIpv4 = extractMappedIpv4(host);
  if (mappedIpv4) {
    return isForbiddenIpv4(mappedIpv4);
  }
  if (host === "::1" || host === "::" || /^(?:0+:){1,7}0*1?$/.test(host)) return true;
  if (/^(fc|fd|fe[89ab]|ff)/i.test(host)) return true;
  return false;
}

export function validateExternalCrawlUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return { valid: false, error: "Invalid protocol" };
    }
    if (isForbiddenHost(parsed.hostname)) {
      return { valid: false, error: "Internal or private network URLs are prohibited" };
    }
    return { valid: true, url: parsed.toString() };
  } catch {
    return { valid: false, error: "Invalid URL" };
  }
}

export async function fetchWithSafeRedirects(
  startUrl,
  fetchOptions = {},
  validateTargetFn = validateExternalCrawlUrl,
  maxRedirects = 3
) {
  let currentUrl = startUrl;
  for (let redirects = 0; redirects <= maxRedirects; redirects++) {
    const res = await fetch(currentUrl, { ...fetchOptions, redirect: "manual" });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers && typeof res.headers.get === "function" ? res.headers.get("location") : null;
      if (!location) return res;
      if (redirects >= maxRedirects) {
        throw new Error("Too many redirects");
      }
      const nextUrl = new URL(location, currentUrl).toString();
      const check = validateTargetFn(nextUrl);
      if (!check.valid) {
        throw new Error(check.error || "Redirect target prohibited");
      }
      currentUrl = check.url;
      continue;
    }
    return res;
  }
  throw new Error("Too many redirects");
}

