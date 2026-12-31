# Changelog

## Unreleased

- fix: A wrong option no longer stops a Quarto 2 build. Both versions now show a warning and write the page. (#44)

## 1.4.0 (2026-12-02)

- fix: Set the options under `revealjs-codefrag` in place of `extensions.codefrag`. Before, Quarto copied the whole `extensions` map, with the options of every other extension, into the Reveal.js configuration of the page.
- feat: `enabled: false` under `revealjs-codefrag` now turns the whole plugin off for the deck, the tooltip fix and the styles included. The reference page lists what it turns off. (#39)
- build: Update the vendored Lua modules to 2.17.0 and the schema module to 2.6.0. A document that still sets `extensions.codefrag` now gets a warning that names `revealjs-codefrag`. (#39)

## 1.3.0 (2026-12-01)

- fix: An annotation tooltip on a highlight step now sits next to the marker that the reader sees, on the slide and in the PDF export. Before, it followed the marker in the unscrolled code, so it drifted down the slide and could leave it.
- feat: Check the attributes of each code block against the schema while the document is built, and report a value of `code-annotation-fragment-indices` that is not a list of numbers separated by commas. The check runs when the document lists `codefrag` under `filters`.
- build: Update the vendored Lua modules to 2.15.1 and the schema module to 2.5.0.
- fix: In the default PDF export, each annotation page now shows only its own tooltip. Before, a page also showed the tooltip of the page before it.
- fix: The `extensions.codefrag` options now reach the plugin, so `enabled` and `patch-tooltip-overflow` take effect, and `on-annotation-shown` takes the name of a global function to run. Before, the plugin always used the defaults.
- refactor: Require Quarto 1.12.1 or later and leave `code-line-fragment-indices` to Quarto. The attribute now takes one value for each highlight step after the first, so remove the leading step-0 value from existing decks.

## 1.2.2 (2026-11-28)

- build: Update the vendored Lua modules to 2.14.0 and the schema module to 2.4.0.

## 1.2.1 (2026-09-23)

### Bug Fixes

- fix: Report a key nested inside an option as a warning rather than an error, so one nested typo does not invalidate the whole configuration. This matches how the extension already reports an unknown key at the top of its own block. (#21)

### Documentation

- docs: Add worked examples for each code block attribute, each line matching rule, each console message and each print setting. Correct the pages where they did not match the code. (#23)
- docs: Serve the extension's social card as the Open Graph image, so a shared link shows the card rather than the first image on the page. (#18)

### Refactoring

- build: Update the vendored Lua modules to 2.3.0, which includes the `schema-check` fix for an extension whose entry points are in a subdirectory. A module no longer carries a version line in its header, so its checksum changes only when its code changes. (#19)
- build: Fetch the schema validator from a Quarto Wizard release asset rather than a raw path inside its repository, which a refactor could move without notice. The vendored file is unchanged. (#20)
- build: Update the vendored Lua modules to 2.5.0, which adds the accessors that read what the schema resolves an option, an element's attributes and a format's options to. The schema validator moves to its own release train and is pinned at `schema-v2.2.0`, which accepts only `true` and `false` as a boolean. (#21)

## 1.2.0 (2026-09-07)

### New Features

- feat: Check the document configuration against the extension schema and report what it does not accept. The deck must name `codefrag` under `filters:` as well as under `revealjs-plugins:` for the check to run. (#14)

## 1.1.1 (2026-08-01)

### Documentation

- docs: Add a documentation website under `docs/`, built on the `atelier` project type and published to <https://m.canouil.dev/quarto-revealjs-codefrag/>, including a deck to step through.
- docs: Trim `README.md` to a landing page pointing at the website.
- docs: Add the Pages workflow, which renders `docs/` on pull requests and deploys it from the release tag.
- docs: Add the Quarto Extensions Updates workflow, scanning `docs` for the website's own dependencies.

## 1.1.0 (2026-05-31)

### Bug Fixes

- fix: Skip `popperInstance.update()` when the anchor is detached between the synthetic `click()` and the deferred `requestAnimationFrame`, preventing a no-op error when slide changes interrupt tooltip mounting.
- fix: Emit a `console.warn` listing the offending position and raw token when `code-annotation-fragment-indices` or `code-line-fragment-indices` contains a non-numeric value, instead of silently leaving the affected slot unindexed.

### Features

- feat: Add `extensions.codefrag.patch-tooltip-overflow` (default `true`) to opt out of the tooltip `appendTo` patch and keep Quarto's default container.
- feat: Add `extensions.codefrag.on-annotation-shown` callback fired after every annotation tooltip is shown (live navigation and PDF export), receiving `{ anchor, slide, targetCell, targetAnnotation, tippy }`.
- feat: Detect overflow-clipping ancestors when patching tooltips; fall back to the slide `<section>` only when an inner container actually clips, otherwise leave Quarto's default `appendTo` in place so nested layouts (e.g. `::: {.columns}`) render with the natural anchor.
- feat: Document and demonstrate annotations inside nested containers in `example.qmd`.

### Documentation

- docs: Document the new options, the validation behaviour, and the nested-container support in `README.md`, `example.qmd`, and `_schema.yml`.

## 1.0.1 (2026-04-27)

### Bug Fixes

- fix: Patch tooltip `appendTo` on every show to escape `overflow: hidden` containers (e.g. `code-window`).

## 1.0.0 (2026-04-18)

- feat: Initial release.
