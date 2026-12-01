/**
 * Regression test for the position of annotation tooltips on scrolled
 * highlight steps.
 *
 * Loads failing-bugs.html in a headless browser and opens the "Bug C" and
 * "Bug D" slides. At each checked step, it asserts that the tooltip stays
 * inside the slide, and that it sits next to the marker in the top highlight
 * copy, or on the code block when the step scrolls the marker out of view.
 * It then opens tooltip-pdf.html in print mode, with one page per fragment,
 * and asserts the same for the tooltip on each page.
 *
 * Run: `node tests/check-tooltip-position.mjs` from the project root.
 * Requires failing-bugs.html and tooltip-pdf.html, beside this file, produced by
 * `quarto render tests`, and puppeteer available via the same resolution
 * rules as fragment-map.mjs.
 */

import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const TESTS_DIR = dirname(fileURLToPath(import.meta.url));
const TARGET_HTML = resolve(TESTS_DIR, "failing-bugs.html");
const PDF_HTML = resolve(TESTS_DIR, "tooltip-pdf.html");
const MAX_GAP_PX = 16;

// Each case opens a slide, steps forward `steps` times, and checks the last
// step. "marker": the tooltip sits next to the marker in the top highlight
// copy. "block": no copy shows the marker, so the tooltip stays on the code.
const CASES = [
  { slide: "bug-c-tooltip-of-a-scrolled-highlight-step", steps: 1, note: "Near the top.", expect: "marker" },
  { slide: "bug-c-tooltip-of-a-scrolled-highlight-step", steps: 2, note: "Near the bottom.", expect: "marker" },
  { slide: "bug-d-tooltip-of-a-line-outside-the-highlight-step", steps: 2, note: "Outside the step.", expect: "block" },
];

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

for (const html of [TARGET_HTML, PDF_HTML]) {
  if (!existsSync(html)) {
    process.stderr.write(`${html} not found. Run \`quarto render tests\` first.\n`);
    process.exit(1);
  }
}

function measure() {
  const slide = Reveal.getCurrentSlide();
  const rect = (el) => {
    const box = el.getBoundingClientRect();
    return { top: box.top, bottom: box.bottom, left: box.left, right: box.right };
  };
  const tip = [...document.querySelectorAll("[data-tippy-root]")].find(
    (root) => getComputedStyle(root).visibility !== "hidden"
  );
  if (!tip) return { error: "no visible tooltip" };
  const note = tip.textContent.trim();
  const dd = [...slide.querySelectorAll("dl.code-annotation-container-grid dd")].find(
    (item) => item.textContent.trim() === note
  );
  const annotation = dd?.previousElementSibling?.dataset.targetAnnotation;
  if (!annotation) return { note, error: "no annotation for the tooltip text" };
  const copies = slide.querySelectorAll("code.has-line-highlights.fragment.visible");
  const top = copies.length > 0 ? copies[copies.length - 1] : slide.querySelector("pre code");
  const marker = top?.querySelector(
    `.code-annotation-anchor[data-target-annotation="${annotation}"]`
  );
  if (!marker) return { note, error: `no marker for annotation ${annotation}` };
  return {
    note,
    box: rect(tip.firstElementChild),
    marker: rect(marker),
    code: rect(top),
    slide: rect(slide),
  };
}

// Distance between two boxes, 0 when they touch or overlap, so a tooltip
// placed on any side of its marker passes.
function boxGap(a, b) {
  return Math.max(0, a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
}

function check(test, result) {
  if (result.error) return result.error;
  if (result.note !== test.note) return `tooltip shows "${result.note}"`;
  const { box, marker, code, slide } = result;
  if (box.top < slide.top || box.bottom > slide.bottom) return "tooltip leaves the slide";
  if (test.expect === "marker") {
    const gap = boxGap(box, marker);
    if (gap > MAX_GAP_PX) return `tooltip is ${Math.round(gap)}px from its marker`;
  } else if (box.bottom < code.top || box.top > code.bottom) {
    return "tooltip is off the code block";
  }
  return null;
}

// In print mode, each fragment step is its own page. Answer, for each page
// with a tooltip, the gap between the tooltip and the marker of its note in
// the top highlight copy of that page.
function measurePdfPages() {
  return [...document.querySelectorAll(".pdf-page")].flatMap((page, index) => {
    const copies = page.querySelectorAll("code.has-line-highlights.fragment.visible");
    const top = copies.length > 0 ? copies[copies.length - 1] : page.querySelector("pre code");
    const dts = page.querySelectorAll("dl.code-annotation-container-grid dt");
    return [...page.querySelectorAll("[data-tippy-root]")].map((tip) => {
      const note = tip.textContent.trim();
      const dt = [...dts].find((item) => item.nextElementSibling?.textContent.trim() === note);
      const marker = top?.querySelector(
        `.code-annotation-anchor[data-target-annotation="${dt?.dataset.targetAnnotation}"]`
      );
      if (!marker) return { page: index, note, error: "no marker for its annotation" };
      const box = tip.firstElementChild.getBoundingClientRect();
      const mark = marker.getBoundingClientRect();
      const gap = Math.max(
        0,
        box.left - mark.right,
        mark.left - box.right,
        box.top - mark.bottom,
        mark.top - box.bottom
      );
      return { page: index, note, gap: Math.round(gap) };
    });
  });
}

function scrollSettled() {
  const copies = [...document.querySelectorAll("code.has-line-highlights.fragment.visible")];
  const now = copies.map((copy) => copy.scrollTop).join(",");
  const settled = window.__codefragScroll === now;
  window.__codefragScroll = now;
  return settled;
}

const puppeteer = await loadPuppeteer();
const browser = await puppeteer.launch({ headless: "new" });
const failures = [];
try {
  for (const test of CASES) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1050, height: 700 });
    await page.goto(`file://${TARGET_HTML}#/${test.slide}`, { waitUntil: "networkidle0" });
    await page.waitForFunction(
      () => typeof Reveal !== "undefined" && Reveal.isReady()
    );
    // Reveal.js animates the scroll of a highlight copy over several frames.
    for (let i = 0; i < test.steps; i++) {
      await page.evaluate(() => Reveal.next());
      await page.waitForFunction(scrollSettled, { polling: 100 });
    }
    try {
      await page.waitForFunction(
        (note) =>
          [...document.querySelectorAll("[data-tippy-root]")].some(
            (root) =>
              getComputedStyle(root).visibility !== "hidden" && root.textContent.trim() === note
          ),
        { timeout: 10_000 },
        test.note
      );
    } catch {
      // measure() and check() report the tooltip that shows, if any.
    }
    const problem = check(test, await page.evaluate(measure));
    if (problem) failures.push(`${test.slide} step ${test.steps}: ${problem}`);
    await page.close();
  }
  const page = await browser.newPage();
  await page.setViewport({ width: 1050, height: 700 });
  await page.goto(`file://${PDF_HTML}?print-pdf`, { waitUntil: "networkidle0" });
  try {
    await page.waitForFunction(
      () => document.querySelectorAll("[data-tippy-root]").length >= 2,
      { timeout: 10_000 }
    );
  } catch {
    // The count check below reports how many tooltips appeared.
  }
  const tips = await page.evaluate(measurePdfPages);
  if (tips.length < 2) failures.push(`print mode: ${tips.length} tooltip(s), expected 2`);
  for (const tip of tips) {
    if (tip.error) {
      failures.push(`print mode page ${tip.page}: "${tip.note}" has ${tip.error}`);
    } else if (tip.gap > MAX_GAP_PX) {
      failures.push(`print mode page ${tip.page}: "${tip.note}" is ${tip.gap}px from its marker`);
    }
  }
  await page.close();

  // failing-bugs.qmd keeps the default pdf-separate-fragments: false, so
  // codefrag copies each page for each annotation step.
  const defaultPage = await browser.newPage();
  await defaultPage.setViewport({ width: 1050, height: 700 });
  await defaultPage.goto(`file://${TARGET_HTML}?print-pdf`, { waitUntil: "networkidle0" });
  await defaultPage.waitForFunction(
    () => document.querySelectorAll("[data-tippy-root]").length > 0,
    { timeout: 10_000 }
  );
  const notesPerPage = await defaultPage.evaluate(() =>
    [...document.querySelectorAll(".pdf-page")].map((pdfPage) =>
      [...pdfPage.querySelectorAll("[data-tippy-root]")].map((tip) => tip.textContent.trim())
    )
  );
  for (const [index, notes] of notesPerPage.entries()) {
    if (notes.length > 1) {
      failures.push(`default print mode page ${index}: ${notes.length} tooltips (${notes.join(" | ")})`);
    }
  }
  const pdfNotes = await defaultPage.evaluate(measurePdfPages);
  for (const tip of pdfNotes) {
    if (tip.error) {
      failures.push(`default print mode page ${tip.page}: "${tip.note}" has ${tip.error}`);
    } else if (tip.gap > MAX_GAP_PX) {
      failures.push(`default print mode page ${tip.page}: "${tip.note}" is ${tip.gap}px from its marker`);
    }
  }
} finally {
  await browser.close();
}

if (failures.length > 0) {
  process.stderr.write("FAIL: a tooltip is not where the reader sees its line:\n");
  for (const failure of failures) process.stderr.write(`  - ${failure}\n`);
  process.exit(1);
}

process.stdout.write(
  `OK: each tooltip sits where the reader sees its line (${CASES.length} slide cases, print mode).\n`
);
