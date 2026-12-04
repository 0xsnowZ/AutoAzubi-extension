/**
 * crawler.js — Retry-capable fetch and company website Impressum/Kontakt crawler.
 */
import { PersistentLRUCache } from "./cache.js";
import { parseHtml, sleep } from "./dom.js";
import { EMAIL_SCORE_TIERS, extractEmailFromHtml, scoreEmailPriority, selectBestEmail } from "./email.js";

export const crawledDomains = new PersistentLRUCache({
  storageKey: "deepEmailDomainCache",
  maxEntries: 500,
  positiveTtlMs: 7 * 24 * 60 * 60 * 1000,
  negativeTtlMs: 24 * 60 * 60 * 1000,
});

const inflightDomainCrawls = new Map();

export async function fetchWithRetry(url, options = {}, retries = 2, baseDelayMs = 1000) {
  const { timeoutMs = 15000, ...restOptions } = options || {};
  for (let attempt = 0; attempt <= retries; attempt++) {
    let timeoutId = null;
    let fetchOpts = restOptions;
    if (!restOptions.signal && timeoutMs > 0 && typeof AbortController !== "undefined") {
      const controller = new AbortController();
      timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      fetchOpts = { ...restOptions, signal: controller.signal };
    }
    try {
      const response = await fetch(url, fetchOpts);
      if (timeoutId) clearTimeout(timeoutId);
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
      if (timeoutId) clearTimeout(timeoutId);
      if (attempt >= retries) throw err;
      console.warn(`[fetchWithRetry] Attempt ${attempt + 1}/${retries + 1} error: ${err.message}`);
    }
    await sleep(baseDelayMs * (attempt + 1));
  }
}

export async function crawlWebsiteForEmail(websiteUrl, signal = null, candidatesOut = null, metaOut = null) {
  if (!websiteUrl) return "";
  if (signal && signal.aborted) return "";

  const discoveredCandidates = Array.isArray(candidatesOut) ? candidatesOut : [];
  const markCleanFetch = (resp) => {
    if (metaOut && resp && resp.success) {
      metaOut.hadCleanFetch = true;
    }
  };
  const considerEmail = (email, sourceUrl) => {
    if (!email) return false;
    discoveredCandidates.push(email);
    if (scoreEmailPriority(email) >= EMAIL_SCORE_TIERS.HR_CAREERS) {
      console.log(`[DeepLookup] Found priority HR/Ausbildung email on ${sourceUrl}: ${email}`);
      return true;
    }
    console.log(`[DeepLookup] Found candidate email on ${sourceUrl}: ${email}`);
    return false;
  };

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
    markCleanFetch(homeResp);

    if (homeResp && homeResp.success && homeResp.text) {
      const homeEmail = extractEmailFromHtml(homeResp.text);
      if (considerEmail(homeEmail, homeUrl)) {
        return homeEmail;
      }
    }
    if (signal && signal.aborted) return selectBestEmail(discoveredCandidates);

    const contactCandidates = [];
    const pageHtml = homeResp && homeResp.success && homeResp.text ? homeResp.text : "";
    if (pageHtml) {
      try {
        const doc = parseHtml(pageHtml);
        const links = Array.from(doc.querySelectorAll("a"));

        const careerLinks = [];
        const impressumLinks = [];
        const kontaktLinks = [];
        for (const a of links) {
          const text = (a.textContent || "").toLowerCase().trim();
          const href = (a.getAttribute("href") || "").trim();
          if (!href || /^(javascript:|mailto:|tel:|#)/i.test(href)) continue;

          const lowerHref = href.toLowerCase();
          const isCareer =
            text.includes("ausbildung") ||
            text.includes("karriere") ||
            text.includes("bewerbung") ||
            lowerHref.includes("ausbildung") ||
            lowerHref.includes("karriere") ||
            lowerHref.includes("career") ||
            lowerHref.includes("jobs");
          const isImpressum =
            text.includes("impressum") ||
            lowerHref.includes("impressum") ||
            lowerHref.includes("imprint");
          const isKontakt =
            text.includes("kontakt") ||
            lowerHref.includes("kontakt") ||
            lowerHref.includes("contact");

          if (isCareer) {
            careerLinks.push(href);
          } else if (isImpressum) {
            impressumLinks.push(href);
          } else if (isKontakt) {
            kontaktLinks.push(href);
          }
        }

        for (const dHref of [...careerLinks, ...impressumLinks, ...kontaktLinks]) {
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
    for (const contactUrl of uniqueContactUrls.slice(0, 3)) {
      if (signal && signal.aborted) return selectBestEmail(discoveredCandidates);
      console.log(`[DeepLookup] Trying dynamic contact page: ${contactUrl}`);
      const resp = await chrome.runtime.sendMessage({
        action: "fetch_text_utf8",
        url: contactUrl,
      });
      markCleanFetch(resp);
      if (resp && resp.success && resp.text) {
        const email = extractEmailFromHtml(resp.text);
        if (considerEmail(email, contactUrl)) {
          return email;
        }
      }
    }

    if (origin + "/" !== homeUrl) {
      if (signal && signal.aborted) return selectBestEmail(discoveredCandidates);
      const originResp = await chrome.runtime.sendMessage({
        action: "fetch_text_utf8",
        url: origin + "/",
      });
      markCleanFetch(originResp);
      if (originResp && originResp.success && originResp.text) {
        const originEmail = extractEmailFromHtml(originResp.text);
        if (considerEmail(originEmail, origin + "/")) {
          return originEmail;
        }
      }
    }

    const standardPaths =
      discoveredCandidates.length > 0
        ? ["/karriere", "/ausbildung", "/impressum", "/kontakt"]
        : ["/impressum", "/kontakt", "/karriere", "/ausbildung", "/imprint", "/de/impressum"];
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

    const maxFallbacks = discoveredCandidates.length > 0 ? 1 : 2;
    for (const contactUrl of remainingFallbacks.slice(0, maxFallbacks)) {
      if (signal && signal.aborted) return selectBestEmail(discoveredCandidates);
      console.log(`[DeepLookup] Trying standard fallback page: ${contactUrl}`);
      const resp = await chrome.runtime.sendMessage({
        action: "fetch_text_utf8",
        url: contactUrl,
      });
      markCleanFetch(resp);
      if (resp && resp.success && resp.text) {
        const email = extractEmailFromHtml(resp.text);
        if (considerEmail(email, contactUrl)) {
          return email;
        }
      }
    }
  } catch (e) {
    console.error("[DeepLookup] Error crawling website for email:", e);
  }

  return selectBestEmail(discoveredCandidates);
}

export async function crawlWebsiteForEmailWithTimeout(websiteUrl, timeoutMs = 5000) {
  if (!websiteUrl) return "";
  try {
    let normalized = websiteUrl.trim();
    if (!/^https?:\/\//i.test(normalized)) {
      normalized = "https://" + normalized.replace(/^\/\//, "");
    }
    const domain = new URL(normalized).hostname.toLowerCase().replace(/^www\./, "");
    if (!domain) return "";

    const cached = await crawledDomains.getAsync(domain);
    if (cached !== undefined) {
      return cached;
    }

    if (inflightDomainCrawls.has(domain)) {
      return inflightDomainCrawls.get(domain);
    }

    const crawlPromise = (async () => {
      const controller = new AbortController();
      const discoveredCandidates = [];
      const crawlMeta = { hadCleanFetch: false };
      let timedOut = false;
      let timeoutId;
      const timeoutPromise = new Promise((resolve) => {
        timeoutId = setTimeout(() => {
          timedOut = true;
          controller.abort();
          resolve(selectBestEmail(discoveredCandidates));
        }, timeoutMs);
      });

      try {
        const email = await Promise.race([
          crawlWebsiteForEmail(normalized, controller.signal, discoveredCandidates, crawlMeta),
          timeoutPromise,
        ]);
        clearTimeout(timeoutId);
        const finalEmail = email || selectBestEmail(discoveredCandidates);
        // Only write negative cache when at least one page loaded cleanly and the crawl didn't time out
        if (finalEmail || (!timedOut && crawlMeta.hadCleanFetch)) {
          await crawledDomains.setAsync(domain, finalEmail || "");
        }
        return finalEmail || "";
      } catch {
        clearTimeout(timeoutId);
        return selectBestEmail(discoveredCandidates);
      } finally {
        inflightDomainCrawls.delete(domain);
      }
    })();

    inflightDomainCrawls.set(domain, crawlPromise);
    return crawlPromise;
  } catch {
    return "";
  }
}

