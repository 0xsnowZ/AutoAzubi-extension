import test from "node:test";
import assert from "node:assert/strict";
import {
  isForbiddenHost,
  isUrlAllowed,
  validateExternalCrawlUrl,
  fetchWithSafeRedirects,
} from "../src/background/security.js";

test("Security - isForbiddenHost blocks loopback, private IPs and non-standard host formats", () => {
  assert.equal(isForbiddenHost("localhost"), true);
  assert.equal(isForbiddenHost("api.localhost"), true);
  assert.equal(isForbiddenHost("127.0.0.1"), true);
  assert.equal(isForbiddenHost("127.0.0.2"), true);
  assert.equal(isForbiddenHost("127.255.255.254"), true);

  assert.equal(isForbiddenHost("0.0.0.0"), true);
  assert.equal(isForbiddenHost("0.1.2.3"), true);

  assert.equal(isForbiddenHost("10.0.0.1"), true);
  assert.equal(isForbiddenHost("10.255.255.255"), true);
  assert.equal(isForbiddenHost("172.16.0.1"), true);
  assert.equal(isForbiddenHost("172.31.255.255"), true);
  assert.equal(isForbiddenHost("192.168.0.1"), true);
  assert.equal(isForbiddenHost("192.168.178.1"), true);
  assert.equal(isForbiddenHost("169.254.1.1"), true);

  assert.equal(isForbiddenHost("2130706433"), true);
  assert.equal(isForbiddenHost("3232235521"), true);

  assert.equal(isForbiddenHost("::1"), true);
  assert.equal(isForbiddenHost("[::1]"), true);
  assert.equal(isForbiddenHost("::"), true);
  assert.equal(isForbiddenHost("[fc00::1]"), true);
  assert.equal(isForbiddenHost("[fd12:3456::1]"), true);
  assert.equal(isForbiddenHost("[fe80::1]"), true);

  assert.equal(isForbiddenHost("myserver.local"), true);
  assert.equal(isForbiddenHost("service.internal"), true);

  assert.equal(isForbiddenHost("google.de"), false);
  assert.equal(isForbiddenHost("arbeitsagentur.de"), false);
  assert.equal(isForbiddenHost("ausbildung.de"), false);
  assert.equal(isForbiddenHost("aubi-plus.de"), false);
  assert.equal(isForbiddenHost("azubi.de"), false);
  assert.equal(isForbiddenHost("8.8.8.8"), false);
  assert.equal(isForbiddenHost("1.1.1.1"), false);
  assert.equal(isForbiddenHost("172.15.0.1"), false);
  assert.equal(isForbiddenHost("172.32.0.1"), false);

  assert.equal(isForbiddenHost(new URL("http://[::ffff:127.0.0.1]").hostname), true);
  assert.equal(isForbiddenHost(new URL("http://[::ffff:169.254.169.254]").hostname), true);
  assert.equal(isForbiddenHost("[0:0:0:0:0:ffff:192.168.1.1]"), true);
  assert.equal(isForbiddenHost(new URL("http://[::ffff:8.8.8.8]").hostname), false);

  assert.equal(isForbiddenHost("100.64.0.1"), true);
  assert.equal(isForbiddenHost("100.127.255.254"), true);
  assert.equal(isForbiddenHost("100.128.0.1"), false);
  assert.equal(isForbiddenHost("224.0.0.1"), true);
  assert.equal(isForbiddenHost("ff02::1"), true);
  assert.equal(isForbiddenHost("fc00::1"), true);
  assert.equal(isForbiddenHost("0x7f000001"), true);

  // Real public DNS hostnames starting with fc/fd/fe8-feb/ff must NOT be confused with IPv6 prefixes
  assert.equal(isForbiddenHost("fc-bayern.de"), false);
  assert.equal(isForbiddenHost("fd-systeme.de"), false);
  assert.equal(isForbiddenHost("fe8-portal.de"), false);
  assert.equal(isForbiddenHost("ff-technik.de"), false);

  // Deprecated IPv4-compatible IPv6 (::/96) and NAT64 prefixes wrapping private IPv4
  assert.equal(isForbiddenHost(new URL("http://[::127.0.0.1]/").hostname), true);
  assert.equal(isForbiddenHost(new URL("http://[::10.0.0.1]/").hostname), true);
  assert.equal(isForbiddenHost(new URL("http://[64:ff9b::127.0.0.1]/").hostname), true);
  assert.equal(isForbiddenHost(new URL("http://[64:ff9b:1::192.168.1.1]/").hostname), true);
  assert.equal(isForbiddenHost("2606:4700:4700::1111"), false);
  assert.equal(isForbiddenHost(new URL("http://[2001:4860:4860::8888]/").hostname), false);
});

test("Security - isUrlAllowed and validateExternalCrawlUrl enforce protocols and hosts", () => {
  assert.equal(isUrlAllowed("https://www.arbeitsagentur.de/jobsuche"), true);
  assert.equal(isUrlAllowed("ftp://arbeitsagentur.de/file"), false);
  assert.equal(isUrlAllowed("javascript:alert(1)"), false);

  assert.equal(validateExternalCrawlUrl("https://example-company.de/impressum").valid, true);
  assert.equal(validateExternalCrawlUrl("file:///etc/passwd").valid, false);
  assert.equal(validateExternalCrawlUrl("http://[::ffff:127.0.0.1]/admin").valid, false);
});

test("Security - fetchWithSafeRedirects blocks redirects to forbidden internal hosts", async () => {
  const originalFetch = global.fetch;
  try {
    global.fetch = async () => ({
      status: 302,
      headers: { get: (name) => (name.toLowerCase() === "location" ? "http://[::ffff:169.254.169.254]/latest" : null) },
    });

    await assert.rejects(
      () => fetchWithSafeRedirects("https://public-site.de/impressum", {}, validateExternalCrawlUrl),
      /Internal or private network URLs are prohibited/
    );

    let callCount = 0;
    global.fetch = async (url) => {
      callCount++;
      if (url === "https://public-site.de/start") {
        return {
          status: 301,
          headers: { get: (name) => (name.toLowerCase() === "location" ? "/impressum" : null) },
        };
      }
      return { status: 200, ok: true, headers: { get: () => null }, text: async () => "ok" };
    };

    const res = await fetchWithSafeRedirects("https://public-site.de/start", {}, validateExternalCrawlUrl);
    assert.equal(res.status, 200);
    assert.equal(callCount, 2);
  } finally {
    global.fetch = originalFetch;
  }
});
