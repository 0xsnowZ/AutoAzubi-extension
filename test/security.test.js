const test = require("node:test");
const assert = require("node:assert/strict");
const { isForbiddenHost } = require("../background.js");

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
});
