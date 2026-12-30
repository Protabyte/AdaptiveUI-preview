import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { checkFigure, checkLayoutText, readCatalog, SetupError } from '../src/index.ts';

const definition = () => ({ version: 1, revision: 'r1', components: { metric: { late: { unit: 'order' }, note: {} } } });
const catalog = readCatalog(definition());
const counted = { component: 'metric', binding: 'late' }, written = { component: 'metric', binding: 'note' };
const provenance = { kind: 'calculated', method: 'm', version: '1', at: '2026-01-12', limits: [] };
const common = { state: 'value', basis: 'All orders', standing: 'current', provenance };
const count = { ...common, quantity: { amount: '7', unit: 'order' } }, words = { ...common, text: 'Delayed' };
const problem = (value: unknown, section = counted) => checkFigure(value, catalog, section).problem;
const frozen = (value: unknown): boolean => typeof value !== 'object' || value === null || (Object.isFrozen(value) && Object.values(value).every(frozen));
const symbol = { [Symbol('s')]: 1 };
const hidden = (value: object, name: string) => Object.defineProperty({ ...value }, name, { value: 'x', enumerable: false });
const never = (): never => { throw new Error('An accessor was called.'); };

test('a catalog is copied, cannot be changed, and must be complete (UI-R104 to R106, R122)', () => {
  const own = definition(), made = readCatalog(own);
  (own.components.metric as Record<string, unknown>).late = { unit: 'percent' };
  assert.equal(checkFigure(count, made, counted).problem, null);
  assert.ok(frozen(made));
  const binding = (value: unknown) => ({ version: 1, revision: 'r', components: { metric: { late: value } } });
  const wrong: unknown[] = [null, [], 'x', () => 1, new Map(), { ...definition(), extra: 1 }, { version: 1, components: definition().components }, { ...definition(), version: 2 }, { ...definition(), version: '1' },
    { ...definition(), revision: ' ' }, { ...definition(), revision: 1 }, { ...definition(), revision: '\ud800' }, { ...definition(), components: {} }, { ...definition(), components: [] }, { ...definition(), components: { metric: {} } },
    { ...definition(), components: { '': { a: {} } } }, { ...definition(), components: { a: { '\u2003': {} } } }, { ...definition(), components: { a: { '\udc00': {} } } }, { ...definition(), ...symbol },
    binding(null), binding([]), binding('order'), binding({ unit: '' }), binding({ unit: null }), binding({ unit: undefined }), binding({ unit: '\ud800' }), binding({ scale: 1 }), binding({ get unit() { return never(); } }), binding(new (class { unit = 'x'; })()),
    { ...definition(), components: { a: { x: { unit: 'order' } }, b: { x: {} } } }, { ...definition(), components: { a: { x: { unit: 'order' } }, b: { x: { unit: 'percent' } } } }];
  for (const [index, value] of wrong.entries()) assert.throws(() => readCatalog(value), SetupError, String(index));
  assert.throws(() => readCatalog(binding({ unit: '' })), { message: 'The catalog is not valid. components > metric > late > Text that is not blank is needed here.' });
  readCatalog({ ...definition(), components: { a: { x: { unit: 'order' } }, b: { x: { unit: 'order' } } } });
  const odd = readCatalog(JSON.parse('{"version":1,"revision":"r","components":{"__proto__":{"constructor":{"unit":" kg "}}}}'));
  assert.equal(checkFigure({ ...common, quantity: { amount: '1', unit: ' kg ' } }, odd, { component: '__proto__', binding: 'constructor' }).problem, null);
});

test('a section the catalog does not list is the host’s mistake (UI-R123)', () => {
  const untouched = { get state() { return never(); } };
  for (const wrong of [null, {}, [], 'metric', { component: 'metric' }, { ...counted, x: 1 }, { ...counted, binding: 'nope' }, { component: 'toString', binding: 'late' }, { component: ['metric'], binding: 'late' }, Object.create(counted), { component: 'metric', get binding() { return never(); } }])
    assert.throws(() => checkFigure(untouched, catalog, wrong as typeof counted), SetupError);
  assert.throws(() => checkFigure(untouched, definition() as never, {} as never), { name: 'SetupError', message: /readCatalog/ });
});

test('a figure is returned as supplied, new and unchangeable (UI-R109, R115, R121)', () => {
  const full = { ...count, standing: { state: 'stale', reason: 'New file' }, provenance: { kind: 'reported', source: 's', at: 'yesterday', evidenceThrough: 'e', limits: ['a', 'b'], references: [{ id: 'r' }, { id: 'q', label: 'l', digest: `sha256:${'0a'.repeat(32)}` }] } };
  for (const [value, section] of [[count, counted], [words, written], [full, counted], [{ ...count, standing: 'not-recorded' }, counted]] as const) {
    const { figure } = checkFigure(value, catalog, section);
    assert.deepEqual(figure, value);
    assert.notEqual(figure, value);
    assert.ok(frozen(figure));
  }
  for (const amount of ['0', '-0', '0.00', '6.50', '-12.3', '123456789012345678901234567890.10']) assert.deepEqual(checkFigure({ ...count, quantity: { amount, unit: 'order' } }, catalog, counted).figure, { ...count, quantity: { amount, unit: 'order' } });
  for (const amount of ['', ' 1', '1 ', '1\n', '+1', '01', '1.', '.5', '1e3', '1,000', '٣', 'NaN', 7, null]) assert.equal(problem({ ...count, quantity: { amount, unit: 'order' } }), 'malformed-result', String(amount));
});

test('a unit must match exactly (UI-R108)', () => {
  assert.equal(problem({ ...count, quantity: { amount: '7', unit: 'orders' } }), 'unit-mismatch');
  assert.equal(problem(words), 'unit-mismatch');
  assert.equal(problem(count, written), 'unit-mismatch');
  assert.equal(problem({ ...words, basis: '' }), 'malformed-result');
});

test('the shape is exact at every level (UI-R111, R115)', () => {
  const origin = (more: object) => ({ ...count, provenance: { ...provenance, ...more } });
  const { standing: _, ...unstated } = count;
  const wrong: unknown[] = [null, undefined, 1, 'value', [], () => 1, {}, { state: undefined }, Object.create({ state: 'missing' }), { get state() { return never(); } }, new (class { state = 'missing'; reason = 'r'; })(),
    common, { ...count, text: 'x' }, { ...count, extra: 1 }, { ...count, extra: undefined }, { ...count, ...symbol }, { ...count, basis: ' \u2003' }, { ...count, basis: 1 }, unstated, { ...count, get basis() { return never(); } },
    { ...count, standing: 'stale' }, { ...count, standing: { state: 'current', reason: 'r' } }, { ...count, standing: { state: 'stale' } }, { ...count, standing: { state: 'stale', reason: '' } }, { ...count, standing: { state: 'not-recorded', reason: 'r' } }, { ...count, standing: null },
    { ...count, quantity: { amount: '7' } }, { ...count, quantity: { amount: '7', unit: 'order', x: 1 } }, { ...count, quantity: '7' }, { ...count, quantity: null },
    origin({ kind: 'guessed' }), { ...count, provenance: { kind: 'guessed', source: 's', at: 'a', limits: [] } }, origin({ source: 's' }), origin({ method: '' }), origin({ kind: 'reported' }), origin({ at: ' ' }), origin({ at: 1 }), origin({ evidenceThrough: null }), origin({ evidenceThrough: undefined }), { ...count, provenance: null },
    origin({ limits: null }), origin({ limits: [''] }), origin({ limits: [, 'a'] }), origin({ limits: new Array(3) }), origin({ limits: Object.assign(['a'], { x: 1 }) }), origin({ limits: { length: 0 } }), origin({ limits: Object.defineProperty(['a'], 0, { get: never, enumerable: true }) }),
    origin({ references: {} }), origin({ references: [{}] }), origin({ references: [{ id: 'a', x: 1 }] }), origin({ references: [{ id: 'a', digest: 'sha256:0A' }] }), origin({ references: [{ id: 'a', digest: `sha256:${'0A'.repeat(32)}` }] }), origin({ references: [{ id: 'a', label: null }] }),
    hidden(count, 'extra'), hidden(count, 'basis'), hidden({ state: 'missing', reason: 'r' }, 'state'), { state: 'missing' }, { state: 'missing', reason: '' }, { state: 'missing', reason: 'r', text: '0' }, { state: 'missing', reason: 'r', quantity: { amount: '0', unit: 'order' } }, { state: 'missing', reason: 'r', label: '' }, { state: 'missing', reason: 'r', provenance: null }];
  for (const [index, value] of wrong.entries()) assert.deepEqual(checkFigure(value, catalog, counted), { figure: null, problem: 'malformed-result' }, String(index));
});

test('an absent state fits every binding (UI-R110)', () => {
  for (const state of ['missing', 'not-applicable', 'not-yet-known', 'inconclusive', 'unavailable']) for (const section of [counted, written])
    for (const value of [{ state, reason: 'r' }, { state, reason: 'r', label: 'l', provenance }]) assert.deepEqual(checkFigure(value, catalog, section).figure, value);
});

test('an unknown state is decided before anything else is looked at (UI-R112)', () => {
  for (const state of ['Value', 'pass', '', 'constructor', 1, null, false, {}, ['value'], () => 1]) assert.equal(problem({ state, get text() { return never(); }, ...symbol }), 'unknown-state');
});

test('withheld keeps its label and reason and nothing else (UI-R125)', () => {
  const hidden = { state: 'withheld', reason: 'Managers only.', ...symbol, extra: undefined, get text() { return never(); }, quantity: { amount: '7', unit: 'order' } };
  assert.deepEqual(checkFigure(hidden, catalog, counted).figure, { state: 'withheld', reason: 'Managers only.' });
  assert.deepEqual(checkFigure({ state: 'withheld' }, catalog, counted).figure, { state: 'withheld' });
  for (const wrong of [{ label: '' }, { reason: 1 }, { label: undefined }, { get reason() { return never(); } }]) assert.equal(problem(Object.defineProperties({ state: 'withheld' }, Object.getOwnPropertyDescriptors(wrong))), 'malformed-result');
});

test('ordinary data from another window is accepted (UI-R124)', () => {
  assert.equal(problem(vm.runInNewContext(`(${JSON.stringify(count)})`)), null);
  assert.equal(problem(Object.assign(Object.create(null), count)), null);
});

// What a host's own object can throw while it is read: errors, other values, and values that throw again when they are looked at.
const looked = (): never => { throw new Error('The thrown value was looked at.'); };
const revoked = () => { const { proxy, revoke } = Proxy.revocable({}, {}); revoke(); return proxy; };
const thrown: unknown[] = [new Error('secret'), new SetupError('secret'), 'secret', { message: 'secret' }, 1, null, undefined, Symbol('secret'), revoked(),
  new Proxy({}, Object.fromEntries(Object.getOwnPropertyNames(Reflect).map(name => [name, looked]))),
  Object.defineProperty(new Error(), 'message', { get: looked }), { get message() { return looked(); } }, Object.assign(new Error(), { message: { toString: looked, [Symbol.toPrimitive]: looked } })];
/** Objects that fail at each step of being read. */
const faulty = [revoked(), ...thrown.flatMap(value => ['getPrototypeOf', 'ownKeys', 'getOwnPropertyDescriptor'].map(step => new Proxy({ version: 1 }, { [step]() { throw value; } })))] as any[];

test('whatever a catalog throws while it is read, the host gets a SetupError with the place and nothing else (UI-R122, R124)', () => {
  const inside: [place: string, catalogWith: (part: unknown) => unknown][] = [
    ['It could not be read.', part => part],
    ['components > It could not be read.', part => ({ ...definition(), components: part })],
    ['components > metric > It could not be read.', part => ({ ...definition(), components: { metric: part } })],
    ['components > metric > late > It could not be read.', part => ({ ...definition(), components: { metric: { late: part } } })],
    ['components > metric > late > Text that is not blank is needed here.', part => ({ ...definition(), components: { metric: { late: { unit: part } } } })],
    ['revision > Text that is not blank is needed here.', part => ({ ...definition(), revision: part })],
  ];
  for (const part of faulty) for (const [place, catalogWith] of inside) {
    let caught: unknown;
    try { readCatalog(catalogWith(part)); } catch (error) { caught = error; }
    assert.ok(caught instanceof SetupError);
    assert.equal(caught.message, `The catalog is not valid. ${place}`);
    assert.deepEqual(Object.getOwnPropertyNames(caught).sort(), ['message', 'name', 'stack']);
    assert.ok(!caught.stack!.includes('secret'));
  }
});

test('whatever a section or a figure throws while it is read, the answer is the documented one (UI-R123, R124)', () => {
  const origin = (part: object) => ({ ...count, provenance: { ...provenance, ...part } });
  for (const part of faulty) {
    assert.throws(() => checkFigure(new Proxy({}, { getPrototypeOf: never }), catalog, part), { name: 'SetupError', message: 'The section is not one of the catalog.' });
    assert.throws(() => checkFigure(count, part, counted), { name: 'SetupError', message: 'Use a catalog made by readCatalog.' });
    assert.throws(() => checkLayoutText('{}', part, () => true), { name: 'SetupError', message: 'Use a catalog made by readCatalog.' });
    for (const figure of [part, { ...count, quantity: part }, { ...count, standing: part }, { ...count, provenance: part }, origin({ limits: part }), origin({ references: part }), origin({ references: [part] })])
      assert.deepEqual(checkFigure(figure, catalog, counted), { figure: null, problem: 'malformed-result' });
  }
});
