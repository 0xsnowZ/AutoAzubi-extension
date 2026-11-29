/**
 * crawler.js — Retry-capable fetch and company website Impressum/Kontakt crawler.
 */
import { parseHtml, sleep } from "./dom.js";
import { extractEmailFromHtml } from "./email.js";

export const crawledDomains = new Map();

export async function fetchWithRetry(url, options = {}, retries = 2, baseDelayMs = 1000) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, options);
      if (response.ok || attempt >= retries) return response;
      if (response.status === 429) {
        const retryAfter = parseInt(response.headers.get("Retry-After")) || 0;
        const wait = Math.max(retryAfter * 1000, baseDelayMs * Math.pow(2, attempt + 2));
        console.warn(`[fetchWithRetry] 429 rate limited, waiting ${wait}ms before retry`);
        await sleep(wait);
        continue;
      }
      console.warn(`[fetchWithRetry] Attempt ${attempt + 1}/${retries + 1} failed (HTTP ${response.status}): ${url}`);
    } catch (err) {
      if (attempt >= retries) throw err;
      console.warn(`[fetchWithRetry] Attempt ${attempt + 1}/${retries + 1} error: ${err.message}`);
    }
    await sleep(baseDelayMs * (attempt + 1));
  }
}

export async function crawlWebsiteForEmail(websiteUrl, signal = null) {
  if (!websiteUrl) return "";
  if (signal && signal.aborted) return "";

  try {
    let rawUrl = websiteUrl.trim();
    if (!/^https?:\/\//i.test(rawUrl)) {
      rawUrl = "https://" + rawUrl.replace(/^\/\//, "");
    }
    const parsedBase = new URL(rawUrl);
    const origin = parsedBase.origin;
    const baseUrl = rawUrl.replace(/\/+$/, "");

    const homeUrl = baseUrl.endsWith("/") ? baseUrl : baseUrl + "/";
    if (signal && signal.aborted) return "";
    const homeResp = await chrome.runtime.sendMessage({
      action: "fetch_text_utf8",
      url: homeUrl,
    });

    if (homeResp && homeResp.success && homeResp.text) {
      const homeEmail = extractEmailFromHtml(homeResp.text);
      if (homeEmail) {
        console.log(`[DeepLookup] Found email on page: ${homeEmail}`);
        return homeEmail;
      }
    }

    const contactCandidates = [];
    const pageHtml = homeResp && homeResp.success && homeResp.text ? homeResp.text : "";
    if (pageHtml) {
      try {
        const doc = parseHtml(pageHtml);
        const links = Array.from(doc.querySelectorAll("a"));

        const dynamicLinks = [];
        for (const a of links) {
          const text = (a.textContent || "").toLowerCase().trim();
          const href = (a.getAttribute("href") || "").trim();
          if (!href || /^(javascript:|mailto:|tel:|#)/i.test(href)) continue;

          const isImpressum =
            text.includes("impressum") ||
            href.toLowerCase().includes("impressum") ||
            href.toLowerCase().includes("imprint");
          const isKontakt =
            text.includes("kontakt") ||
            href.toLowerCase().includes("kontakt") ||
            href.toLowerCase().includes("contact");

          if (isImpressum) {
            dynamicLinks.unshift(href);
          } else if (isKontakt) {
            dynamicLinks.push(href);
          }
        }

        for (const dHref of dynamicLinks) {
          try {
            const resolved = new URL(dHref, homeUrl).href;
            if (["http:", "https:"].includes(new URL(resolved).protocol)) {
              contactCandidates.push(resolved);
            }
          } catch {}
        }
      } catch {}
    }

    const uniqueContactUrls = [...new Set(contactCandidates)].filter((u) => u !== homeUrl && u !== origin + "/");
    for (const contactUrl of uniqueContactUrls.slice(0, 2)) {
      if (signal && signal.aborted) return "";
      console.log(`[DeepLookup] Trying dynamic contact page: ${contactUrl}`);
      const resp = await chrome.runtime.sendMessage({
        action: "fetch_text_utf8",
        url: contactUrl,
      });
      if (resp && resp.success && resp.text) {
        const email = extractEmailFromHtml(resp.text);
        if (email) {
          console.log(`[DeepLookup] Found email on ${contactUrl}: ${email}`);
          return email;
        }
      }
    }

    if (origin + "/" !== homeUrl) {
      if (signal && signal.aborted) return "";
      const originResp = await chrome.runtime.sendMessage({
        action: "fetch_text_utf8",
        url: origin + "/",
      });
      if (originResp && originResp.success && originResp.text) {
        const originEmail = extractEmailFromHtml(originResp.text);
        if (originEmail) {
          console.log(`[DeepLookup] Found email on root homepage: ${originEmail}`);
          return originEmail;
        }
      }
    }

    const standardPaths = ["/impressum", "/kontakt", "/imprint", "/de/impressum"];
    const fallbackCandidates = [];
    for (const p of standardPaths) {
      fallbackCandidates.push(new URL(p, origin).href);
      if (baseUrl !== origin) {
        try {
          fallbackCandidates.push(new URL(p, baseUrl + "/").href);
        } catch {}
      }
    }

    const remainingFallbacks = [...new Set(fallbackCandidates)].filter(
      (u) => u !== homeUrl && u !== origin + "/" && !uniqueContactUrls.includes(u)
    );

    for (const contactUrl of remainingFallbacks.slice(0, 2)) {
      if (signal && signal.aborted) return "";
      console.log(`[DeepLookup] Trying standard fallback page: ${contactUrl}`);
      const resp = await chrome.runtime.sendMessage({
        action: "fetch_text_utf8",
        url: contactUrl,
      });
      if (resp && resp.success && resp.text) {
        const email = extractEmailFromHtml(resp.text);
        if (email) {
          console.log(`[DeepLookup] Found email on ${contactUrl}: ${email}`);
          return email;
        }
      }
    }
  } catch (e) {
    console.error("[DeepLookup] Error crawling website for email:", e);
  }

  return "";
}

export async function crawlWebsiteForEmailWithTimeout(websiteUrl, timeoutMs = 5000) {
  try {
    const domain = new URL(websiteUrl).hostname;
    if (crawledDomains.has(domain)) {
      return crawledDomains.get(domain);
    }
    const controller = new AbortController();
    let timeoutId;
    const timeoutPromise = new Promise((resolve) => {
      timeoutId = setTimeout(() => {
        controller.abort();
        resolve("");
      }, timeoutMs);
    });

    const email = await Promise.race([
      crawlWebsiteForEmail(websiteUrl, controller.signal),
      timeoutPromise,
    ]);
    clearTimeout(timeoutId);
    crawledDomains.set(domain, email);
    return email;
  } catch {
    return "";
  }
}

