import * as esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";

const isWatch = process.argv.includes("--watch");
const distDir = path.resolve("dist");

const entryPoints = [
  { in: "src/background/index.js", out: "background" },
  { in: "src/scrapers/arbeitsagentur.js", out: "arbeitsagentur_script" },
  { in: "src/scrapers/ausbildung.js", out: "ausbildung_script" },
  { in: "src/scrapers/aubiplus.js", out: "aubiplus_script" },
  { in: "src/scrapers/azubi.js", out: "azubi_script" },
  { in: "src/scrapers/gmaps.js", out: "gmaps_script" },
  { in: "src/popup/main.js", out: "popup" },
  { in: "src/popup/export_inject.js", out: "popup_csv" },
];

const buildOptions = {
  entryPoints,
  outdir: distDir,
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["chrome110"],
  charset: "utf8",
  metafile: true,
  logLevel: "warning",
};

function printBundleSummary(result) {
  const outputs = result?.metafile?.outputs || {};
  for (const [outFile, info] of Object.entries(outputs)) {
    if (!outFile.endsWith(".js")) continue;
    const rel = path.relative(process.cwd(), outFile);
    const kb = (info.bytes / 1024).toFixed(1);
    console.log(`  built ${rel} (${kb} KB)`);
  }
}

async function main() {
  fs.mkdirSync(distDir, { recursive: true });

  if (isWatch) {
    const ctx = await esbuild.context({
      ...buildOptions,
      plugins: [
        {
          name: "log-rebuild",
          setup(build) {
            build.onEnd((result) => {
              if (result.errors.length === 0) {
                console.log(`[watch] rebuild succeeded (${new Date().toLocaleTimeString()})`);
                printBundleSummary(result);
              }
            });
          },
        },
      ],
    });
    await ctx.watch();
    console.log("[watch] watching src/ for changes...");
    return;
  }

  // Clean stale JS files before full build
  for (const file of fs.readdirSync(distDir)) {
    if (file.endsWith(".js") || file.endsWith(".js.map")) {
      fs.unlinkSync(path.join(distDir, file));
    }
  }

  const result = await esbuild.build(buildOptions);
  console.log("AutoAzubi build complete:");
  printBundleSummary(result);
}

main().catch((err) => {
  console.error("Build failed:", err);
  process.exit(1);
});

