const test = require("node:test");
const assert = require("node:assert/strict");
const {
  isForbiddenHost,
  isUrlAllowed,
  validateExternalCrawlUrl,
  fetchWithSafeRedirects,
} = require("../background.js");

test("Security - isForbiddenHost blocks loopback, private IPs and non-standard host formats", () => {
  // Loopback (IPv4 127.0.0.0/8)
  assert.equal(isForbiddenHost("localhost"), true);
  assert.equal(isForbiddenHost("api.localhost"), true);
  assert.equal(isForbiddenHost("127.0.0.1"), true);
  assert.equal(isForbiddenHost("127.0.0.2"), true);
  assert.equal(isForbiddenHost("127.255.255.254"), true);

  // Zero network
  assert.equal(isForbiddenHost("0.0.0.0"), true);
  assert.equal(isForbiddenHost("0.1.2.3"), true);

  // Private IPv4 (RFC 1918 & link-local)
  assert.equal(isForbiddenHost("10.0.0.1"), true);
  assert.equal(isForbiddenHost("10.255.255.255"), true);
  assert.equal(isForbiddenHost("172.16.0.1"), true);
  assert.equal(isForbiddenHost("172.31.255.255"), true);
  assert.equal(isForbiddenHost("192.168.0.1"), true);
  assert.equal(isForbiddenHost("192.168.178.1"), true);
  assert.equal(isForbiddenHost("169.254.1.1"), true);

  // Non-standard decimal/integer notation
  assert.equal(isForbiddenHost("2130706433"), true);
  assert.equal(isForbiddenHost("3232235521"), true);

  // IPv6 loopback, unspecified, and local ranges
  assert.equal(isForbiddenHost("::1"), true);
  assert.equal(isForbiddenHost("[::1]"), true);
  assert.equal(isForbiddenHost("::"), true);
  assert.equal(isForbiddenHost("[fc00::1]"), true);
  assert.equal(isForbiddenHost("[fd12:3456::1]"), true);
  assert.equal(isForbiddenHost("[fe80::1]"), true);

  // Local TLDs
  assert.equal(isForbiddenHost("myserver.local"), true);
  assert.equal(isForbiddenHost("service.internal"), true);

  // Allowed public domains & public IPs
  assert.equal(isForbiddenHost("google.de"), false);
  assert.equal(isForbiddenHost("arbeitsagentur.de"), false);
  assert.equal(isForbiddenHost("ausbildung.de"), false);
  assert.equal(isForbiddenHost("aubi-plus.de"), false);
  assert.equal(isForbiddenHost("azubi.de"), false);
  assert.equal(isForbiddenHost("8.8.8.8"), false);
  assert.equal(isForbiddenHost("1.1.1.1"), false);
  assert.equal(isForbiddenHost("172.15.0.1"), false); // public range outside 172.16-31
  assert.equal(isForbiddenHost("172.32.0.1"), false); // public range outside 172.16-31

  // IPv4-mapped IPv6 & normalized hex forms
  assert.equal(isForbiddenHost(new URL("http://[::ffff:127.0.0.1]").hostname), true);
  assert.equal(isForbiddenHost(new URL("http://[::ffff:169.254.169.254]").hostname), true);
  assert.equal(isForbiddenHost("[0:0:0:0:0:ffff:192.168.1.1]"), true);
  assert.equal(isForbiddenHost(new URL("http://[::ffff:8.8.8.8]").hostname), false);

  // CGNAT (100.64.0.0/10), multicast, and hex integer IPs
  assert.equal(isForbiddenHost("100.64.0.1"), true);
  assert.equal(isForbiddenHost("100.127.255.254"), true);
  assert.equal(isForbiddenHost("100.128.0.1"), false);
  assert.equal(isForbiddenHost("224.0.0.1"), true);
  assert.equal(isForbiddenHost("ff02::1"), true);
  assert.equal(isForbiddenHost("0x7f000001"), true);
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
