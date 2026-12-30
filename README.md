# AdaptiveUI

**Let a model arrange your screen without letting it write your screen.**

You list the sections your application can show. A model proposes which of them answer a request, and in what order. AdaptiveUI accepts the whole proposal or refuses it with one reason. A second check makes sure every figure has the unit you declared, or says why there is no figure.

- **Refuses, never repairs.** An invented section, an extra property or a repeated name refuses the whole layout. You show your usual screen.
- **Safe to log and pass on.** A refusal is a reason code and a position. It never repeats what the model wrote.
- **Missing is not zero.** A figure is a value or one of six states, such as `missing` or `withheld`, with its reason.
- **Small.** Three functions in TypeScript, about 3 KB compressed. No dependencies, no network, no model calls. Works with React, web components, a server or a terminal.

> **Developer preview.** The contract may change. Not for production use. See [limitations](#limitations).

## Try it

```bash
git clone https://github.com/Protabyte/AdaptiveUI-preview.git
```

**In a browser:** open `examples/order-desk.html` from that folder. It needs no server and no install. Pick a question, edit the proposal, break it, and see what your code would receive.

**In a terminal:** you need Node.js 22.18 or later. So far it was tested with version 26 only.

```bash
cd AdaptiveUI-preview
npm install
npm run example
```

## Quickstart

The package is not on npm yet. Build it in the folder you cloned:

```bash
npm install
npm pack
```

Then install it in your own project, here one next to that folder:

```bash
npm install ../AdaptiveUI-preview/protabyte-adaptive-ui-0.1.0-preview.1.tgz
```

```ts
import { checkFigure, checkLayoutText, readCatalog } from '@protabyte/adaptive-ui';

// 1. List what a screen may contain.
const catalog = readCatalog({
  version: 1,
  revision: '2026-01',
  components: {
    metric: { 'late-orders': { unit: 'order' }, 'fill-rate': { unit: 'percent' } },
    table: { 'orders-at-risk': {} },
  },
});

// 2. Check what the model proposed. It is accepted whole or refused whole.
const reply = '{"version":1,"sections":[{"component":"metric","binding":"fill-rate"},{"component":"table","binding":"orders-at-risk"}]}';
const { layout, problem } = checkLayoutText(reply, catalog, section => section.component === 'metric');
if (!layout) throw new Error(`Show your usual screen instead: ${problem.reason}`);

// 3. Check each figure before you draw it. This one arrives as a ratio, but the catalog says percent.
const answer = checkFigure({
  state: 'value',
  quantity: { amount: '0.935', unit: 'ratio' },
  basis: 'Orders shipped in the last 7 days',
  standing: 'current',
  provenance: { kind: 'reported', source: 'Warehouse feed', at: '2026-01-12', limits: [] },
}, catalog, layout.sections[0]);

console.log(layout.sections.map(section => section.binding)); // [ 'fill-rate', 'orders-at-risk' ]
console.log(answer);                                          // { figure: null, problem: 'unit-mismatch' }
```

The model said what to show. It never supplied the figure, the title or the action.

## How it fits together

```text
 your catalog ──► model ──► proposed layout (text)
      │                          │
      │                          ▼
      └──────────────►  checkLayoutText ──► refused: your usual screen
                                 │ accepted
                                 ▼
        your data ──►  checkFigure, for each figure ──► refused: "Unavailable"
                                 │ accepted
                                 ▼
                      your components draw it
                                 │ someone presses a button
                                 ▼
                      your server decides again
```

| AdaptiveUI does | Your application does |
|---|---|
| Checks names, order, shape and units | Chooses the catalog and calls the model |
| Gives one reason for a refusal | Shows the usual screen and logs the reason |
| Says whether a figure may be shown | Reads the data this reader may see, words it and draws it |
| | Decides every action on the server |

**An accepted layout is not permission.** It says that the names are on your list. It does not say that this reader may see the data or press the button.

## API

```ts
readCatalog(value: unknown): Catalog

checkLayoutText(text: string | Uint8Array, catalog: Catalog, required: (section: Section) => boolean):
  { layout: Layout; problem: null } | { layout: null; problem: Problem }

checkFigure(value: unknown, catalog: Catalog, section: Section):
  { figure: Result; problem: null } | { figure: null; problem: FigureProblem }
```

- **`readCatalog`** copies your catalog, so later changes to your object have no effect.
- **`checkLayoutText`** takes the model's text, not a parsed object. A parser drops repeated names before you can see them.
- **`required`** is your rule for what every screen must have, for example at least one metric. Return `() => true` if you have none.
- **`SetupError`** is thrown for a mistake in your own code or catalog. A bad proposal or figure never throws it.

The full rules are in [docs/CONTRACT.md](docs/CONTRACT.md).

### When a layout is refused

| `problem.reason` | What happened |
|---|---|
| `malformed-layout` | Not JSON, or not `version` and `sections` |
| `unsupported-version` | The version is not 1 |
| `no-sections`, `too-many-sections` | Fewer than 1 or more than 12 |
| `malformed-section` | Something other than `component` and `binding`, such as a figure, a link or a command |
| `unknown-component`, `unknown-binding` | Not on your list |
| `repeated-binding` | The same content twice |
| `required-section-missing` | Nothing satisfied your rule |

The four section problems also have `index`, counted from zero.

### When a figure is refused

| `problem` | What happened |
|---|---|
| `unit-mismatch` | Another unit than the catalog declares. Nothing is converted |
| `unknown-state` | A state this version does not know |
| `malformed-result` | A missing, extra or blank member, or data that is not plain |

### A figure

```ts
// A value
{ state: 'value', quantity: { amount: '93.50', unit: 'percent' }, basis: 'Last 7 days', standing: 'current',
  provenance: { kind: 'calculated', method: 'fill-rate', version: '3', at: '2026-01-12', limits: [] } }

// No value, and why
{ state: 'missing', reason: 'The file for Monday has not arrived.' }
```

- **Amounts are text**, so `93.50` stays `93.50`.
- **States without a value:** `missing`, `not-applicable`, `not-yet-known`, `inconclusive`, `unavailable`, `withheld`.
- **`standing`** says whether the figure still holds: `current`, `not-recorded`, or `stale`, `challenged`, `superseded` or `withdrawn` with a reason. Show anything but `current` in words beside the figure.

## Examples

One fictional order desk, drawn by three hosts from the same check.

| Example | Shows |
|---|---|
| [quickstart.ts](examples/quickstart.ts) | The code above |
| [desk.ts](examples/desk.ts) | The shared part: catalog, both checks, the usual screen, one failing section, permission on the server |
| [schema.ts](examples/schema.ts) | A JSON Schema from your catalog, for a model's structured-output setting |
| [console.ts](examples/console.ts) | The server side, printed as text |
| [web.ts](examples/web.ts) | A web component, without a framework |
| [react.tsx](examples/react.tsx) | The same screen in React |

The package holds these files too, to read and copy. Run them in the repository.

They draw nine common sections: metric, status, chart, table, list, timeline, note, form and panel. **These are examples to copy. The library has no components of its own**, and your catalog can use any names.

### With a model

1. Give the model the question, and the schema from [schema.ts](examples/schema.ts) in its structured-output setting. Ask only for the layout.
2. Pass its text to `checkLayoutText`. A schema helps the model get it right. It does not replace the check.
3. On a refusal, show your usual screen. You can ask the model once more and send it only the reason and the index.

Support for JSON Schema differs between model providers. This schema has not been tried with one.

## Is this the right tool?

| You want | Use |
|---|---|
| A model to choose and order sections you already have | AdaptiveUI |
| The same screen on the web and in a terminal | AdaptiveUI |
| A saved personal layout, checked again when it opens | AdaptiveUI |
| An agent to compose new interfaces from buttons, fields and text | [A2UI](https://a2ui.org/), a much larger open project |
| To validate any other JSON | A JSON Schema validator |

**Why not only a JSON Schema?** A schema can express most of the layout rules. It cannot see a name that the text gives twice, because parsing has already dropped one. It does not give one fixed reason that is safe to pass on. And it does not know your units or why a figure is missing.

## Limitations

- **Experimental.** The contract may change between previews.
- It checks names, order, shape and units. **It does not judge whether a layout is useful or a figure is true.**
- It grants no permission and hides nothing. Don't send a client data its reader may not see.
- The states of a figure are not verdicts. Don't turn a pass or a fail into one of them.
- It sets no limit on the size of the text. Limit it before the call.
- Figures must be plain data. A JavaScript `Proxy` is not supported and not detected. Take data from code you don't trust as JSON text, and parse it yourself.
- It draws nothing and makes no accessibility claim. The demo is an example, not a component set.
- It does not record what a layout leaves out.
- TypeScript only. No agreement with another language is claimed.

## Roadmap

No dates are promised.

| Next | Then | Not planned |
|---|---|---|
| Bridge from an accepted layout to an A2UI message | React renderer, after an accessibility review | A protocol, component set or theme |
| The layout check in C#, from the same cases | Edits and saved views | Model calls inside the library |

## Check it yourself

In the folder you cloned:

```bash
npm run check
```

This builds the library, checks the types and runs every test offline. It fails unless each required test ran exactly once and passed, so a skipped or missing test does not go unnoticed.

| In the repository | What it is |
|---|---|
| `docs/CONTRACT.md` | The rules |
| `conformance/` | 37 shared cases with their expected answers, and 12 wrong versions of the library that must fail them |
| `features/` | The same 37 cases, and the demo, as scenarios to read. No tool runs these files. The tests only check that no scenario is missing or left over |
| `test/` | The tests that run |

Passing them is not a certification, and it does not replace an independent review.

Maintainer: [@dkdewitt](https://github.com/dkdewitt). Please open an issue for feedback or bugs. For a security problem, see [SECURITY.md](SECURITY.md).

## License

[Apache-2.0](LICENSE). Copyright 2026 Protabyte, LLC. See [NOTICE](NOTICE).
