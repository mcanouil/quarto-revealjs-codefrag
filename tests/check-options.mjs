/**
 * Regression test for the `revealjs-codefrag` options block.
 *
 * The project sets `enabled: true` under `revealjs-codefrag`.
 * Loads options-disabled.html, rendered from a deck that sets
 * `enabled: false` and `patch-tooltip-overflow: false`, and asserts that the
 * options reach the Reveal.js configuration, that codefrag adds no
 * annotation fragment, and that its stylesheet does not apply.
 * Loads options-disabled-string.html, whose deck writes `enabled: "false"`
 * as a string, and asserts that the plugin stays off there too, as the
 * schema reads that string as `false`.
 * The same deck sets options for another extension under `extensions`, and
 * the test asserts that they stay out of the rendered page.
 * Then loads options-callback.html, rendered from a deck that names a global
 * function in `on-annotation-shown` and takes `enabled` from the project,
 * asserts that the plugin starts, steps to each annotation, and asserts that
 * the function runs for each one.
 * Last, loads options-missing-callback.html, whose deck names a function
 * that no script defines, and asserts that the plugin writes one warning and
 * no error while stepping through the annotations.
 * Finally, loads options-no-patch.html, whose deck sets
 * `patch-tooltip-overflow: false` around a clipping container, and asserts
 * that the tooltip stays in the container Quarto picks, not the slide.
 *
 * Run: `node tests/check-options.mjs` from the project root.
 * It first renders options-disabled.qmd with `QUARTO_SCHEMA_STRICT=1`, and
 * fails if that render stops: the deck lists the filter and holds an invalid
 * attribute, so the render stops only if the schema check ignores
 * `enabled: false`.
 * Requires the other options-*.html decks beside this file, produced by
 * `quarto render tests`, and puppeteer available via the same resolution
 * rules as fragment-map.mjs.
 */

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const TESTS_DIR = dirname(fileURLToPath(import.meta.url));
const TARGET_HTML = resolve(TESTS_DIR, "options-disabled.html");
const STRING_HTML = resolve(TESTS_DIR, "options-disabled-string.html");
const CALLBACK_HTML = resolve(TESTS_DIR, "options-callback.html");
const MISSING_CALLBACK_HTML = resolve(TESTS_DIR, "options-missing-callback.html");
const NO_PATCH_HTML = resolve(TESTS_DIR, "options-no-patch.html");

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

// The disabled deck lists the filter and holds an invalid attribute, so a
// strict render stops if the schema check runs on a deck with enabled: false.
const strictRender = spawnSync("quarto", ["render", resolve(TESTS_DIR, "options-disabled.qmd")], {
  cwd: resolve(TESTS_DIR, ".."),
  env: { ...process.env, QUARTO_SCHEMA_STRICT: "1" },
  stdio: ["ignore", "pipe", "pipe"],
  encoding: "utf8",
});
if (strictRender.status !== 0) {
  process.stderr.write(strictRender.stdout || "");
  process.stderr.write(strictRender.stderr || "");
  process.stderr.write(
    "FAIL: the strict render of options-disabled.qmd stopped, so the schema check ran on a deck with enabled: false.\n"
  );
  process.exit(1);
}

for (const html of [TARGET_HTML, STRING_HTML, CALLBACK_HTML, MISSING_CALLBACK_HTML, NO_PATCH_HTML]) {
  if (!existsSync(html)) {
    process.stderr.write(`${html} not found. Run \`quarto render tests\` first.\n`);
    process.exit(1);
  }
}

const puppeteer = await loadPuppeteer();
const browser = await puppeteer.launch({ headless: "new" });
const failures = [];
try {
  if (readFileSync(TARGET_HTML, "utf8").includes("codefrag-leak-marker")) {
    failures.push("the options of another extension, under `extensions`, are in the rendered page");
  }

  const page = await browser.newPage();
  await page.goto(`file://${TARGET_HTML}`, { waitUntil: "networkidle0" });
  await page.waitForFunction(() => typeof Reveal !== "undefined" && Reveal.isReady());
  const state = await page.evaluate(() => ({
    options: Reveal.getConfig().revealjsCodefrag ?? null,
    fragments: document.querySelectorAll(".code-annotation-fragment").length,
    styled: Reveal.getRevealElement().classList.contains("codefrag"),
  }));
  for (const key of ["enabled", "patch-tooltip-overflow"]) {
    if (state.options?.[key] !== false) {
      failures.push(`${key} is ${JSON.stringify(state.options?.[key])} in the Reveal.js configuration, expected false`);
    }
  }
  if (state.fragments !== 0) {
    failures.push(`${state.fragments} annotation fragment(s) on a deck with enabled: false`);
  }
  if (state.styled) {
    failures.push("the plugin stylesheet applies on a deck with enabled: false");
  }
  await page.close();

  // The schema reads the string "false" as false, so the plugin must too.
  const stringPage = await browser.newPage();
  await stringPage.goto(`file://${STRING_HTML}`, { waitUntil: "networkidle0" });
  await stringPage.waitForFunction(() => typeof Reveal !== "undefined" && Reveal.isReady());
  const stringFragments = await stringPage.evaluate(
    () => document.querySelectorAll(".code-annotation-fragment").length
  );
  if (stringFragments !== 0) {
    failures.push(`${stringFragments} annotation fragment(s) on a deck with enabled: "false"`);
  }
  await stringPage.close();

  const callbackPage = await browser.newPage();
  await callbackPage.goto(`file://${CALLBACK_HTML}#/annotated-code`, { waitUntil: "networkidle0" });
  await callbackPage.waitForFunction(() => typeof Reveal !== "undefined" && Reveal.isReady());
  // The deck sets no `enabled`, so the plugin starts from the project value.
  const started = await callbackPage.evaluate(() => ({
    enabled: Reveal.getConfig().revealjsCodefrag?.enabled,
    fragments: document.querySelectorAll(".code-annotation-fragment").length,
    styled: Reveal.getRevealElement().classList.contains("codefrag"),
  }));
  if (started.enabled !== true) {
    failures.push(`enabled is ${JSON.stringify(started.enabled)} on a deck that takes the project value, expected true`);
  }
  if (started.fragments === 0 || !started.styled) {
    failures.push("the plugin did not start on a deck that takes enabled: true from the project");
  }
  // codefrag batches tooltip updates per animation frame, so wait for each step.
  for (let step = 1; step <= 3; step++) {
    await callbackPage.evaluate(() => Reveal.next());
    const ran = await callbackPage
      .waitForFunction((count) => window.codefragShownLog.length >= count, { timeout: 5_000 }, step)
      .then(() => true, () => false);
    if (!ran) break;
  }
  const shown = await callbackPage.evaluate(() => window.codefragShownLog);
  if (shown.join(",") !== "1,2,3") {
    failures.push(`on-annotation-shown ran for annotations [${shown.join(",")}], expected [1,2,3]`);
  }
  await callbackPage.close();

  const missingPage = await browser.newPage();
  const messages = [];
  missingPage.on("console", (msg) => messages.push({ type: msg.type(), text: msg.text() }));
  await missingPage.goto(`file://${MISSING_CALLBACK_HTML}#/annotated-code`, { waitUntil: "networkidle0" });
  await missingPage.waitForFunction(() => typeof Reveal !== "undefined" && Reveal.isReady());
  for (const note of ["Load dplyr.", "Pipe mtcars.", "Filter rows."]) {
    await missingPage.evaluate(() => Reveal.next());
    const shownNote = await missingPage
      .waitForFunction(
        (text) =>
          [...document.querySelectorAll("[data-tippy-root]")].some(
            (root) => getComputedStyle(root).visibility !== "hidden" && root.textContent.trim() === text
          ),
        { timeout: 5_000 },
        note
      )
      .then(() => true, () => false);
    if (!shownNote) {
      failures.push(`no tooltip "${note}" on the missing-callback deck`);
      break;
    }
  }
  const warnings = messages.filter(
    (msg) => msg.type === "warn" && msg.text.includes("[codefrag] on-annotation-shown names")
  );
  if (warnings.length !== 1) {
    failures.push(`${warnings.length} missing-callback warning(s) over 3 tooltips, expected 1`);
  }
  const errors = messages.filter((msg) => msg.type === "error");
  if (errors.length > 0) {
    failures.push(`console error with a missing callback: ${errors[0].text}`);
  }
  await missingPage.close();

  const noPatchPage = await browser.newPage();
  await noPatchPage.goto(`file://${NO_PATCH_HTML}#/annotated-code`, { waitUntil: "networkidle0" });
  await noPatchPage.waitForFunction(() => typeof Reveal !== "undefined" && Reveal.isReady());
  await noPatchPage.evaluate(() => Reveal.next());
  const tooltipShown = await noPatchPage
    .waitForFunction(
      () =>
        [...document.querySelectorAll("[data-tippy-root]")].some(
          (root) => getComputedStyle(root).visibility !== "hidden"
        ),
      { timeout: 5_000 }
    )
    .then(() => true, () => false);
  if (!tooltipShown) {
    failures.push("no tooltip on the patch-tooltip-overflow: false deck");
  } else {
    const parent = await noPatchPage.evaluate(() => {
      const root = [...document.querySelectorAll("[data-tippy-root]")].find(
        (item) => getComputedStyle(item).visibility !== "hidden"
      );
      return root.parentElement.matches("section") ? "slide" : root.parentElement.className;
    });
    if (parent === "slide") {
      failures.push("patch-tooltip-overflow: false still moved the tooltip to the slide");
    }
  }
} finally {
  await browser.close();
}

if (failures.length > 0) {
  process.stderr.write("FAIL: the revealjs-codefrag options do not reach the plugin:\n");
  for (const failure of failures) process.stderr.write(`  - ${failure}\n`);
  process.exit(1);
}

process.stdout.write("OK: the revealjs-codefrag options reach the plugin.\n");
