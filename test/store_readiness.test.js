import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function readPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  const sig = "89504e470d0a1a0a";
  assert.equal(buf.subarray(0, 8).toString("hex"), sig, `${filePath} must be a valid PNG`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function listFilesRecursive(dirPath) {
  const results = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

test("Store Readiness - manifest.json MV3 paths, CSP, and square PNG icon dimensions are valid", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));

  assert.equal(manifest.manifest_version, 3);
  assert.equal(
    manifest.content_security_policy?.extension_pages,
    "script-src 'self'; object-src 'self';"
  );

  assert.ok(fs.existsSync(path.join(ROOT, manifest.action.default_popup)), "default_popup must exist");
  assert.ok(fs.existsSync(path.join(ROOT, manifest.background.service_worker)), "service_worker bundle must exist");

  for (const cs of manifest.content_scripts || []) {
    for (const jsFile of cs.js || []) {
      assert.ok(fs.existsSync(path.join(ROOT, jsFile)), `Missing content script bundle: ${jsFile}`);
    }
  }

  for (const war of manifest.web_accessible_resources || []) {
    for (const resPath of war.resources || []) {
      assert.equal(resPath.includes("*"), false, `Unexpected wildcard in web_accessible_resources: ${resPath}`);
      assert.ok(fs.existsSync(path.join(ROOT, resPath)), `Missing web_accessible_resource: ${resPath}`);
    }
  }

  for (const iconMap of [manifest.icons, manifest.action.default_icon]) {
    for (const [sizeStr, relPath] of Object.entries(iconMap)) {
      const expected = parseInt(sizeStr, 10);
      const absPath = path.join(ROOT, relPath);
      assert.ok(fs.existsSync(absPath), `Missing icon: ${relPath}`);
      const dims = readPngDimensions(absPath);
      assert.equal(dims.width, expected, `${relPath} width must equal ${expected}`);
      assert.equal(dims.height, expected, `${relPath} height must equal ${expected}`);
    }
  }
});

test("Store Readiness - _locales messages meet Chrome Web Store length limits", () => {
  const localesDir = path.join(ROOT, "_locales");
  const locales = fs.readdirSync(localesDir);
  assert.deepEqual(locales.sort(), ["ar", "de", "en", "fr"]);

  for (const lang of locales) {
    const msg = JSON.parse(fs.readFileSync(path.join(localesDir, lang, "messages.json"), "utf8"));
    const name = msg.extName?.message || "";
    const desc = msg.extDesc?.message || "";
    assert.ok(name.length > 0 && name.length <= 45, `_locales/${lang} extName length invalid: ${name.length}`);
    assert.ok(desc.length > 0 && desc.length <= 132, `_locales/${lang} extDesc exceeds 132 chars: ${desc.length}`);
  }
});

test("Store Readiness - zero unsafe innerHTML/eval sinks or remote scripts in source & extension HTML", () => {
  const srcFiles = listFilesRecursive(path.join(ROOT, "src")).filter((f) => f.endsWith(".js"));
  for (const file of srcFiles) {
    const content = fs.readFileSync(file, "utf8");
    const rel = path.relative(ROOT, file);
    assert.equal(/\.\s*(?:innerHTML|outerHTML)\s*=/.test(content), false, `Disallowed innerHTML/outerHTML in ${rel}`);
    assert.equal(/\beval\s*\(|new\s+Function\s*\(/.test(content), false, `Disallowed dynamic code eval in ${rel}`);
  }

  for (const htmlRel of ["popup.html", "welcome.html", "docs/privacy-policy.html"]) {
    const html = fs.readFileSync(path.join(ROOT, htmlRel), "utf8");
    assert.equal(/<script[^>]+src=["']https?:/i.test(html), false, `Remote script tag found in ${htmlRel}`);
  }
});

test("Store Readiness - LICENSE and package script include all runtime extension assets", () => {
  assert.ok(fs.existsSync(path.join(ROOT, "LICENSE")), "MIT LICENSE file must exist");
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  const packCmd = pkg.scripts?.package || "";
  for (const required of [
    "manifest.json",
    "LICENSE",
    "_locales/",
    "popup.html",
    "welcome.html",
    "docs/privacy-policy.html",
    "styles.css",
    "fonts.css",
    "fonts/",
    "icons/",
    "captcha.mp3",
    "finished.mp3",
    "xlsx.mini.min.js",
    "dist/*.js",
  ]) {
    assert.ok(packCmd.includes(required), `package script missing '${required}'`);
  }
});

test("Store Readiness - store screenshots in docs/assets/screenshots match Chrome Web Store 1280x800 dimensions", () => {
  const shotsDir = path.join(ROOT, "docs/assets/screenshots");
  const shots = fs.readdirSync(shotsDir).filter((f) => f.endsWith(".png"));
  assert.ok(shots.length >= 1 && shots.length <= 5, "Expected 1-5 store screenshots");
  for (const shot of shots) {
    const dims = readPngDimensions(path.join(shotsDir, shot));
    assert.equal(dims.width, 1280, `${shot} must be 1280px wide`);
    assert.equal(dims.height, 800, `${shot} must be 800px tall`);
  }
});

test("Store Readiness - .gitignore keeps dist/*.js bundles tracked so GitHub downloads load directly", () => {
  const gitignore = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8");
  const lines = gitignore.split(/\r?\n/).map((l) => l.trim());
  assert.equal(lines.includes("dist/"), false, ".gitignore must not ignore the dist/ folder");
  assert.equal(lines.includes("dist/*.js"), false, ".gitignore must not ignore dist/*.js bundles");
});
