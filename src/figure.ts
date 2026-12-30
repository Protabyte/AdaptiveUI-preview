import { unitOf, type Catalog, type Section } from './catalog.ts';
import { list, member, members, object, only, refuse, text } from './data.ts';

export type AbsentState = 'missing' | 'not-applicable' | 'not-yet-known' | 'inconclusive' | 'withheld' | 'unavailable';
export type Standing = 'current' | 'not-recorded'
  | { readonly state: 'stale' | 'challenged' | 'superseded' | 'withdrawn'; readonly reason: string };
export type Provenance =
  ({ readonly kind: 'calculated'; readonly method: string; readonly version: string } | { readonly kind: 'reported'; readonly source: string })
  & { readonly at: string; readonly evidenceThrough?: string; readonly limits: readonly string[];
      readonly references?: readonly { readonly id: string; readonly label?: string; readonly digest?: string }[] };
export type Quantity = { readonly amount: string; readonly unit: string };

/** A checked figure. These states describe a figure. They are not verdicts. */
export type Result =
  | { readonly state: 'value'; readonly basis: string; readonly standing: Standing; readonly provenance: Provenance }
    & ({ readonly text: string; readonly quantity?: undefined } | { readonly quantity: Quantity; readonly text?: undefined })
  | { readonly state: Exclude<AbsentState, 'withheld'>; readonly label?: string; readonly reason: string; readonly provenance?: Provenance }
  | { readonly state: 'withheld'; readonly label?: string; readonly reason?: string };

export type FigureProblem = 'unknown-state' | 'malformed-result' | 'unit-mismatch';
export type FigureCheck = { figure: Result; problem: null } | { figure: null; problem: FigureProblem };

const absent: readonly unknown[] = ['missing', 'not-applicable', 'not-yet-known', 'inconclusive', 'unavailable'];
const outdated: readonly unknown[] = ['stale', 'challenged', 'superseded', 'withdrawn'];

/** Check one figure's shape and unit. The catalog and the section are the host's own, so a mistake there throws `SetupError`. */
export function checkFigure(value: unknown, catalog: Catalog, section: Section): FigureCheck {
  const unit = unitOf(catalog, section);
  let figure: Result | null;
  try {
    figure = read(value);
  } catch { // whatever went wrong while reading, the figure is not shown (UI-R124)
    return { figure: null, problem: 'malformed-result' };
  }
  if (!figure) return { figure: null, problem: 'unknown-state' };
  if (figure.state === 'value' && figure.quantity?.unit !== unit) return { figure: null, problem: 'unit-mismatch' };
  return { figure, problem: null };
}

/** Null for an unknown state. Throws for any other fault. */
function read(value: unknown): Result | null {
  const from = object(value), state = member(from, 'state');
  if (state === undefined) refuse('A figure needs a state.');
  if (state === 'withheld') return Object.freeze({ state, ...given({ label: member(from, 'label'), reason: member(from, 'reason') }) });
  if (state === 'value') {
    const rest = only(members(from, 'state'), 'text', 'quantity', 'basis', 'standing', 'provenance');
    if (Object.hasOwn(rest, 'text') === Object.hasOwn(rest, 'quantity')) refuse('A value has either text or a quantity.');
    const shown = Object.hasOwn(rest, 'text') ? { text: text(rest.text) } : { quantity: quantity(rest.quantity) };
    return Object.freeze({ state, ...shown, basis: text(rest.basis), standing: standing(rest.standing), provenance: provenance(rest.provenance) });
  }
  if (!absent.includes(state)) return null;
  const { reason, label, provenance: origin } = only(members(from, 'state'), 'reason', 'label', 'provenance');
  return Object.freeze({ state: state as Exclude<AbsentState, 'withheld'>, ...given({ label }), reason: text(reason),
    ...(origin === undefined ? {} : { provenance: provenance(origin) }) });
}

/** The optional texts that were supplied. One that was left out stays left out (UI-R115). */
function given<Name extends string>(texts: Record<Name, unknown>): { [K in Name]?: string } {
  const kept: { [K in Name]?: string } = {};
  for (const name in texts) if (texts[name] !== undefined) kept[name] = text(texts[name]);
  return kept;
}

function quantity(value: unknown): Quantity {
  const { amount, unit } = only(members(value), 'amount', 'unit');
  if (typeof amount !== 'string' || !/^-?(0|[1-9][0-9]*)(\.[0-9]+)?$/.test(amount)) refuse('An amount is a decimal number written as text.');
  return Object.freeze({ amount, unit: text(unit) });
}

function standing(value: unknown): Standing {
  if (value === 'current' || value === 'not-recorded') return value;
  const { state, reason } = only(members(value), 'state', 'reason');
  if (!outdated.includes(state)) refuse('Unknown standing.');
  return Object.freeze({ state: state as Exclude<Standing, string>['state'], reason: text(reason) });
}

function provenance(value: unknown): Provenance {
  const from = members(value), shared = ['kind', 'at', 'evidenceThrough', 'limits', 'references'];
  const rest = () => ({ at: text(from.at), ...given({ evidenceThrough: from.evidenceThrough }), limits: Object.freeze(list(from.limits).map(text)),
    ...(from.references === undefined ? {} : { references: Object.freeze(list(from.references).map(reference)) }) });
  if (from.kind === 'calculated') {
    only(from, 'method', 'version', ...shared);
    return Object.freeze({ kind: from.kind, method: text(from.method), version: text(from.version), ...rest() });
  }
  if (from.kind !== 'reported') refuse('Unknown origin.');
  only(from, 'source', ...shared);
  return Object.freeze({ kind: from.kind, source: text(from.source), ...rest() });
}

function reference(value: unknown) {
  const { id, label, digest } = only(members(value), 'id', 'label', 'digest');
  if (digest !== undefined && (typeof digest !== 'string' || !/^sha256:[0-9a-f]{64}$/.test(digest))) refuse('A digest is sha256: and 64 hexadecimal digits.');
  return Object.freeze({ id: text(id), ...given({ label }), ...(digest === undefined ? {} : { digest }) });
}
