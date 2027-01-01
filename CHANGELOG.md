# Changelog

Previews can change the contract. Each entry says what to change in your code.

## 0.1.0-preview.1

The first developer preview, with contract version 0.2-draft.

- `readCatalog` reads your list of sections, content and units.
- `checkLayoutText` accepts a proposed layout whole, or refuses it with one reason.
- `checkFigure` checks one figure: its shape, its unit, or why it is absent.
- An offline demo, and the same example for a console, a web component and React.
- 37 shared cases with expected answers, and 12 wrong versions of the library that must fail them.

It is experimental and not for production use. See its [limitations](README.md#limitations).
