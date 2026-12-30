# Contract

Version 0.2-draft. This is what the library promises, and what the tests check. Rule numbers such as UI-R015 are stable names. Gaps in the numbers are rules for parts that are not in this preview.

MUST and MUST NOT mark what every implementation has to do. A rule marked **host** is your application's duty. The library can't check it.

## 1. A layout

```text
{ "version": 1, "sections": [ { "component": <text>, "binding": <text> }, ... ] }
```

A **component** is a kind of section. A **binding** names the content that fills it. The library gives no meaning to either.

### The order of checks

The first matching row decides.

| | Reason | `index` | When | Rule |
|---|---|---|---|---|
| 1 | `malformed-layout` | | The text is unreadable | UI-R015, R116, R117 |
| 2 | `malformed-layout` | | Not an object, a name given twice in the layout object, or no `version` | UI-R002, R015, R119 |
| 3 | `unsupported-version` | | `version` is not one | UI-R002, R003, R100 |
| 4 | `malformed-layout` | | Members other than `version` and `sections`, or `sections` is not a list | UI-R004 |
| 5 | `no-sections`, `too-many-sections` | | Fewer than 1 or more than 12 | UI-R005 |
| 6 | `malformed-section` | yes | Not an object with exactly the texts `component` and `binding`, or a name given twice | UI-R006, R015, R120 |
| 7 | `unknown-component`, `unknown-binding` | yes | Not in the catalog | UI-R007, R008 |
| 8 | `repeated-binding` | yes | The binding was already used in this layout, under any component | UI-R009 |
| 9 | `required-section-missing` | | No section satisfies the required rule | UI-R011 |

Rows 6 to 8 are applied to one section at a time, in order (UI-R010).

### Rules

| Rule | |
|---|---|
| UI-R001, R121 | An accepted layout MUST hold version 1 and the proposed sections in the proposed order, and nothing else. It is new and cannot be changed at any depth |
| UI-R012, R102 | A refusal MUST be one reason, with `index` only for a section. It MUST NOT repeat any part of the input |
| UI-R013 | A layout is refused whole. Nothing is dropped, repaired or reordered |
| UI-R014, R118 | Names are compared exactly, after their escapes are read: case matters, and nothing is trimmed or normalized |
| UI-R016 | The answer depends only on the text, the catalog and the required rule. The library reads and sends nothing |
| UI-R090, R091 | A layout MUST NOT be able to carry an action, address, command, value, free text or permission. Checking one MUST NOT start an action of the host |
| UI-R103 | UI-R016 and UI-R091 are about the library's own code. What the required rule does is the host's |
| UI-R100 | The version is one if the number as written is exactly one: `1`, `1.0`, `1e0` and `10e-1` are; `1.00000000000000000001`, `"1"` and `true` are not. A large exponent is never expanded |
| UI-R101 | The required rule is called only after every section has passed, once for each section in order, and not again after the first `true`. An answer other than `true` or `false`, a promise included, throws `SetupError`. An error it throws reaches the host unchanged |
| UI-R116 | Text given as a string is looked at in UTF-16 before anything is converted, so half of a surrogate pair can't be hidden by an encoder |
| UI-R117 | Unreadable text is: bytes that are not UTF-8; a byte order mark at the start; anything that is not JSON (RFC 8259); more than white space after the value; more than 64 levels; half of a surrogate pair, raw or escaped |

A later format may add reasons. **Host:** treat a reason you don't know as a refusal.

## 2. A catalog

```json
{ "version": 1, "revision": "2026-01",
  "components": {
    "metric": { "late-orders": { "unit": "order" }, "fill-rate": { "unit": "percent" } },
    "table":  { "orders": {} } } }
```

| Rule | |
|---|---|
| UI-R104 | Exactly `version`, `revision` and `components`. The version is the number 1 |
| UI-R105 | At least one component, and at least one binding for each. A binding holds nothing, or exactly `unit`. The revision, names and units are text that is not blank and holds no half of a surrogate pair. They are kept as given |
| UI-R106 | A binding listed under two components has the same unit under both, or none under both |
| UI-R107 | **Host:** if you store a layout, store the catalog's revision beside it and check the layout again before use |
| UI-R122 | A faulty catalog throws `SetupError`. The answer is a copy that cannot be changed at any depth. Only a catalog made by `readCatalog` is accepted |

## 3. A figure

```text
value      = { "state": "value", "text" or "quantity", "basis", "standing", "provenance" }
absent     = { "state": "missing" | "not-applicable" | "not-yet-known" | "inconclusive" | "unavailable",
               "reason", "label"?, "provenance"? }
withheld   = { "state": "withheld", "label"?, "reason"? }

quantity   = { "amount": <decimal number as text>, "unit": <text> }
standing   = "current" | "not-recorded"
             | { "state": "stale" | "challenged" | "superseded" | "withdrawn", "reason" }
provenance = { "kind": "calculated", "method", "version" } or { "kind": "reported", "source" },
             plus { "at", "evidenceThrough"?, "limits": [ <text>, ... ],
                    "references"?: [ { "id", "label"?, "digest"? }, ... ] }
```

`limits` may be empty. A `digest` is `sha256:` and 64 lower-case hexadecimal digits.

### The order of checks

| | Answer | When |
|---|---|---|
| 1 | throws `SetupError` | The catalog was not made by `readCatalog`, or the section is not in it (UI-R123) |
| 2 | `malformed-result` | Not a plain object, or no `state` |
| 3 | `unknown-state` | The state is not one of the seven. Nothing else is looked at |
| 4 | the figure, or `malformed-result` | The state is `withheld`. Only `label` and `reason` are looked at and returned (UI-R125) |
| 5 | `malformed-result` | A missing, extra, blank or wrongly typed member at any level (UI-R111) |
| 6 | `unit-mismatch` | A value that does not fit the unit in the catalog (UI-R108) |

### Rules

| Rule | |
|---|---|
| UI-R060, R108 | A binding with a unit takes a `quantity` in exactly that unit. A binding without one takes `text`. No unit is converted |
| UI-R061, R109 | An amount follows `-?(0\|[1-9][0-9]*)(\.[0-9]+)?` and is returned with the digits supplied. A JSON number is not an amount |
| UI-R110 | A genuine zero is a value. An absent state fits every binding and MUST NOT carry `text` or `quantity` |
| UI-R112 | The answer never repeats a refused value. **Host:** show a refused figure as unavailable |
| UI-R113 | Figures are checked one at a time. **Host:** a chart calls the check for each point, so that a point without data never becomes zero |
| UI-R114 | `not-recorded` means that the source does not say whether the figure still holds. **Host:** show it in words beside the figure |
| UI-R115 | Nothing is filled in. A value without `standing` is `malformed-result`. An optional member that was left out stays left out |
| UI-R121 | An accepted figure is new and cannot be changed at any depth |

These states describe a figure. They are not verdicts.

## 4. Plain data

Catalogs, sections and figures MUST be plain data (UI-R124). Anything else throws `SetupError` for a catalog or a section, and is `malformed-result` for a figure.

- **A plain object** is an object literal or parsed JSON, also from another window. An object of a class is not.
- **A plain list** is an array without gaps and without members of its own.
- **Every member** has a text name, is visible, and holds a value. An accessor, a symbol, a hidden member and `undefined` are not allowed.

The library finds an accessor without calling it. Each value is copied once, and only the copy is checked and returned.

**The limit.** JavaScript can't tell a `Proxy` from the object behind it, and looking at one runs its code. Proxies are not supported and not detected. An error thrown while a figure is read gives `malformed-result`; for a catalog or a section it gives `SetupError`.

**Host:** take data from code you don't trust as JSON text, and parse it on your side. Turning a live object into text is no protection, because that step can itself run its code.
