/**
 * Regression test for the `extensions.codefrag` options block.
 *
 * Loads options-disabled.html, rendered from a deck that sets
 * `enabled: false` and `patch-tooltip-overflow: false`, and asserts that the
 * options reach the Reveal.js configuration and that codefrag adds no
 * annotation fragment.
 * Then loads options-callback.html, rendered from a deck that names a global
 * function in `on-annotation-shown`, steps to each annotation, and asserts
 * that the function runs for each one.
 *
 * Run: `node tests/check-options.mjs` from the project root.
 * Requires options-disabled.html and options-callback.html, beside this file, produced by
 * `quarto render tests`, and puppeteer available via the same resolution
 * rules as fragment-map.mjs.
 */

import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const TESTS_DIR = dirname(fileURLToPath(import.meta.url));
const TARGET_HTML = resolve(TESTS_DIR, "options-disabled.html");
const CALLBACK_HTML = resolve(TESTS_DIR, "options-callback.html");

async function loadPuppeteer() {
  const tryPaths = [
    process.env.PUPPETEER_PATH,
    "puppeteer",
    "/opt/homebrew/lib/node_modules/decktape/node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js",
    "/usr/local/lib/node_modules/decktape/node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js",
    "/opt/homebrew/lib/node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js",
    "/usr/local/lib/node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js",
  ].filter(Boolean);
  for (const p of tryPaths) {
    try {
      const mod = await import(p);
      return mod.default ?? mod;
    } catch {}
  }
  throw new Error(
    "Could not resolve puppeteer. Install it globally (`npm install -g puppeteer`) " +
      "or set $PUPPETEER_PATH to the puppeteer entry module."
  );
}

for (const html of [TARGET_HTML, CALLBACK_HTML]) {
  if (!existsSync(html)) {
    process.stderr.write(`${html} not found. Run \`quarto render tests\` first.\n`);
    process.exit(1);
  }
}

const puppeteer = await loadPuppeteer();
const browser = await puppeteer.launch({ headless: "new" });
const failures = [];
try {
  const page = await browser.newPage();
  await page.goto(`file://${TARGET_HTML}`, { waitUntil: "networkidle0" });
  await page.waitForFunction(() => typeof Reveal !== "undefined" && Reveal.isReady());
  const state = await page.evaluate(() => ({
    options: Reveal.getConfig().extensions?.codefrag ?? null,
    fragments: document.querySelectorAll(".code-annotation-fragment").length,
  }));
  for (const key of ["enabled", "patch-tooltip-overflow"]) {
    if (state.options?.[key] !== false) {
      failures.push(`${key} is ${JSON.stringify(state.options?.[key])} in the Reveal.js configuration, expected false`);
    }
  }
  if (state.fragments !== 0) {
    failures.push(`${state.fragments} annotation fragment(s) on a deck with enabled: false`);
  }
  await page.close();

  const callbackPage = await browser.newPage();
  await callbackPage.goto(`file://${CALLBACK_HTML}#/annotated-code`, { waitUntil: "networkidle0" });
  await callbackPage.waitForFunction(() => typeof Reveal !== "undefined" && Reveal.isReady());
  // codefrag batches tooltip updates per animation frame, so wait for each step.
  for (let step = 1; step <= 3; step++) {
    await callbackPage.evaluate(() => Reveal.next());
    try {
      await callbackPage.waitForFunction(
        (count) => window.codefragShownLog.length >= count,
        { timeout: 5_000 },
        step
      );
    } catch {
      // The comparison below reports what the callback received.
    }
  }
  const shown = await callbackPage.evaluate(() => window.codefragShownLog);
  if (shown.join(",") !== "1,2,3") {
    failures.push(`on-annotation-shown ran for annotations [${shown.join(",")}], expected [1,2,3]`);
  }
} finally {
  await browser.close();
}

if (failures.length > 0) {
  process.stderr.write("FAIL: the extensions.codefrag options do not reach the plugin:\n");
  for (const failure of failures) process.stderr.write(`  - ${failure}\n`);
  process.exit(1);
}

process.stdout.write("OK: the extensions.codefrag options reach the plugin.\n");
