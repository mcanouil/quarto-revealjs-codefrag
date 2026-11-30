/**
 * Regression test for the position of annotation tooltips on scrolled
 * highlight steps.
 *
 * Loads failing-bugs.html in a headless browser, opens the "Bug C" slide,
 * and steps through its fragments. At each step with a note, it asserts that
 * the tooltip sits next to the marker that the reader sees, which is the
 * marker in the top highlight copy, and that it stays inside the slide.
 *
 * Run: `node tests/check-tooltip-position.mjs` from the project root.
 * Requires failing-bugs.html, beside this file, produced by
 * `quarto render tests`, and puppeteer available via the same resolution
 * rules as fragment-map.mjs.
 */

import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const TESTS_DIR = dirname(fileURLToPath(import.meta.url));
const TARGET_HTML = resolve(TESTS_DIR, "failing-bugs.html");
const SLIDE_ID = "bug-c-tooltip-of-a-scrolled-highlight-step";
const MAX_GAP_PX = 16;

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

if (!existsSync(TARGET_HTML)) {
  process.stderr.write(
    `failing-bugs.html not found at ${TARGET_HTML}. Run \`quarto render tests\` first.\n`
  );
  process.exit(1);
}

function measure() {
  const slide = Reveal.getCurrentSlide();
  const tip = [...document.querySelectorAll("[data-tippy-root]")].find(
    (root) => getComputedStyle(root).visibility !== "hidden"
  );
  if (!tip) return { fragment: Reveal.getIndices().f, tip: null };
  const note = tip.textContent.trim();
  const dd = [...slide.querySelectorAll("dl.code-annotation-container-grid dd")].find(
    (item) => item.textContent.trim() === note
  );
  const annotation = dd?.previousElementSibling?.dataset.targetAnnotation;
  const copies = slide.querySelectorAll("code.has-line-highlights.fragment.visible");
  const top = copies.length > 0 ? copies[copies.length - 1] : slide.querySelector("pre code");
  const marker = top.querySelector(
    `.code-annotation-anchor[data-target-annotation="${annotation}"]`
  );
  const box = tip.firstElementChild.getBoundingClientRect();
  const mark = marker.getBoundingClientRect();
  const frame = slide.getBoundingClientRect();
  return {
    fragment: Reveal.getIndices().f,
    tip: note,
    gap: Math.min(Math.abs(box.bottom - mark.top), Math.abs(box.top - mark.bottom)),
    inside: box.top >= frame.top && box.bottom <= frame.bottom,
  };
}

const puppeteer = await loadPuppeteer();
const browser = await puppeteer.launch({ headless: "new" });
const steps = [];
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1050, height: 700 });
  await page.goto(`file://${TARGET_HTML}#/${SLIDE_ID}`, { waitUntil: "networkidle0" });
  await page.waitForFunction(
    () => typeof Reveal !== "undefined" && Reveal.isReady()
  );
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => Reveal.next());
    await new Promise((done) => setTimeout(done, 700));
    steps.push(await page.evaluate(measure));
  }
} finally {
  await browser.close();
}

const failures = steps.filter(
  (step) => step.tip === null || step.gap > MAX_GAP_PX || !step.inside
);
if (steps.length !== 2 || failures.length > 0) {
  process.stderr.write("FAIL: a tooltip is missing, away from its marker, or off the slide:\n");
  for (const step of steps) process.stderr.write(`  - ${JSON.stringify(step)}\n`);
  process.exit(1);
}

process.stdout.write(
  `OK: each tooltip sits within ${MAX_GAP_PX}px of its visible marker (${steps.length} steps).\n`
);
