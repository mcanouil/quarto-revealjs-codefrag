# Tests

Regression checks for the codefrag plugin.

## `fragment-map.mjs`

Renders `example.qmd`, loads the deck in a headless browser, and asserts every annotated or line-highlighted slide produces the expected fragment map (fragment index plus a label for each annotation and highlight step).

Run from the project root:

```bash
node tests/fragment-map.mjs
```

Skip the render step if `index.html` is already up to date:

```bash
node tests/fragment-map.mjs --no-render
```

## `check-warnings.mjs`

Loads `failing-bugs.html` and asserts the validation warnings emitted by `parseFragmentIndices` for non-numeric `code-annotation-fragment-indices` tokens are visible in the browser console.

The fixture is `failing-bugs.qmd`, in this directory.
It renders through the `_quarto.yml` project beside it, which copies the extension in before the render and removes the copy afterwards.
Quarto looks for `_extensions` in the directory of the file it renders, and that copy is how it finds the `codefrag` plugin.

Render the fixture first, then run the check from the project root:

```bash
quarto render tests
node tests/check-warnings.mjs
```

## `check-tooltip-position.mjs`

Loads `failing-bugs.html`, steps through the "Bug C" and "Bug D" slides, and makes sure that each annotation tooltip stays inside the slide.
The tooltip must sit next to the marker in the visible highlight copy, or on the code block when the step scrolls the marker out of view.
Reveal.js scrolls each highlight copy to its lines, so this marker can be far from the marker in the original code.
The check then opens `tooltip-pdf.html` in print mode, with `pdf-separate-fragments: true`, and makes sure that the tooltip on each page sits next to its marker.
Last, it opens `failing-bugs.html` in print mode, with the default `pdf-separate-fragments: false`, and makes sure that each page shows one tooltip at most, next to its marker.

The fixtures are `failing-bugs.qmd` and `tooltip-pdf.qmd`, in this directory.

Render the fixture first, then run the check from the project root:

```bash
quarto render tests
node tests/check-tooltip-position.mjs
```

## `check-options.mjs`

The `_quarto.yml` project sets `enabled: true` under `revealjs-codefrag`.

The check first renders `options-enabled-invalid.qmd`, `options-disabled.qmd` and `options-disabled-string.qmd`.
The three decks list `codefrag` under `filters` and have a code block with invalid `code-annotation-fragment-indices`.
`options-enabled-invalid.qmd` leaves `enabled` on, `options-disabled.qmd` sets `enabled: false`, and `options-disabled-string.qmd` sets `enabled: "false"`.
The schema check must report the attribute on the first deck, and must report nothing on the other two decks.

Then the check loads `options-disabled.html`, whose deck also sets `patch-tooltip-overflow: false` under `revealjs-codefrag`.
It makes sure that both values reach the RevealJS deck configuration, that the plugin adds no annotation fragment, and that the stylesheet of the plugin does not apply.
The same deck sets options for another extension under `extensions`, and the check makes sure that those options are absent from the rendered page.
It loads `options-disabled-string.html`, whose deck writes `enabled: "false"` as a string, and makes sure that the plugin stays off.
It loads `options-callback.html`, whose deck names a global function in `on-annotation-shown` and takes `enabled` from the project.
It makes sure that the plugin starts, and that the function runs for each annotation.
It loads `options-missing-callback.html`, whose deck names a function that no script defines, and makes sure that the plugin writes one warning and no error.
Last, it loads `options-no-patch.html`, whose deck sets `patch-tooltip-overflow: false` around a clipping container, and makes sure that the tooltip stays in the container that Quarto picks.

Render the fixture first, then run the check from the project root:

```bash
quarto render tests
node tests/check-options.mjs
```

## `check-no-errors.mjs`

Loads `../index.html`, walks every fragment forward then backward, and asserts no `console.error` was emitted.
Run after `quarto render example.qmd`:

```bash
node tests/check-no-errors.mjs
```

## Requirements

- `quarto` on `PATH` (for the renders).
- Puppeteer available in one of:
  - the module specifier `puppeteer` (`npm install -g puppeteer`),
  - the path pointed to by `$PUPPETEER_PATH`,
  - the puppeteer bundled with `decktape` (Homebrew or npm global install).

## Updating the snapshot

When the expected output legitimately changes (e.g. after adding a slide to `example.qmd` or changing fragment semantics), update the `EXPECTED` object at the top of `fragment-map.mjs`.
The test compares only annotation fragments and line-highlight clones; text and container fragments are intentionally ignored.
