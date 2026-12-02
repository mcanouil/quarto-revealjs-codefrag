# Reveal.js Code Annotation Fragments Extension for Quarto

A Reveal.js plugin that turns Quarto code annotations into fragments, so they are stepped through with the arrow keys rather than arriving all at once.

Annotations synchronise with line highlighting where both are used, and the tooltips are repositioned so they are not clipped.

## Installation

```bash
quarto add mcanouil/quarto-revealjs-codefrag@1.3.0
```

This will install the extension under the `_extensions` subdirectory.
If you are using version control, you will want to check in this directory.

## Turn the plugin off

The plugin reads its configuration from the `revealjs-codefrag` key.
Set `enabled: false` to turn the plugin off.
The [reference](https://m.canouil.dev/quarto-revealjs-codefrag/reference.html#options) lists what it turns off.

The value can come from `_quarto.yml`, so it applies to all the decks of a project:

```yaml
revealjs-codefrag:
  enabled: true
```

A deck can turn the plugin off for its own page in its front matter:

```yaml
---
revealjs-plugins:
  - codefrag
revealjs-codefrag:
  enabled: false
---
```

## Schema check

The check of the document options and the code block attributes is opt-in.
List the extension as a filter next to the plugin to turn it on:

```yaml
filters:
  - codefrag
revealjs-plugins:
  - codefrag
```

## Documentation

The full documentation lives at <https://m.canouil.dev/quarto-revealjs-codefrag/>: every option, the per-block fragment indices, the tooltip overflow fix, the callback, and a deck to step through.

[`example.qmd`](example.qmd) is a short, standalone starting point you can copy.

## Licence

[MIT](https://github.com/mcanouil/quarto-revealjs-codefrag?tab=MIT-1-ov-file#readme).
