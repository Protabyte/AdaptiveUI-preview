// The shared cases, and the wrong implementations that must fail them. A failure names the case and not its answer.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import * as library from '../src/index.ts';

type Case = { id: string; input: any; expected: any; compare: 'exact' | 'contains' };
const root = fileURLToPath(new URL('..', import.meta.url));
const json = (name: string) => JSON.parse(readFileSync(join(root, 'conformance', name), 'utf8'));
const { cases, catalogs } = json('cases.json') as { cases: Case[]; catalogs: Record<string, Record<string, string[]>> };
const inScope = cases.filter(({ input }) => input.operation === 'check' || input.operation === 'show-quantity');

function answer({ readCatalog, checkLayoutText, checkFigure }: typeof library, input: Case['input']) {
  if (input.operation === 'check') {
    const components = Object.fromEntries(Object.entries(catalogs[input.catalog]).map(([name, bindings]) => [name, Object.fromEntries(bindings.map(binding => [binding, {}]))]));
    const { layout, problem } = checkLayoutText(input.layoutText ?? JSON.stringify(input.layout), readCatalog({ version: 1, revision: 'cases', components }),
      section => input.required.anyComponent.includes(section.component));
    return layout ? { accepted: true, layout } : { accepted: false, ...problem };
  }
  const section = { component: 'metric', binding: 'figure' };
  const { figure, problem } = checkFigure({ state: 'value', quantity: input.quantity, basis: 'case', standing: 'current', provenance: { kind: 'reported', source: 'case', at: 'case', limits: [] } },
    readCatalog({ version: 1, revision: 'cases', components: { metric: { figure: { unit: input.declaredUnit } } } }), section);
  // The words for a refused figure are the host's. This runner plays the host.
  return figure?.state === 'value' ? { amountText: figure.quantity?.amount, unit: figure.quantity?.unit } : { figureText: null, stateWords: 'Unavailable', refused: problem };
}

function passes(implementation: typeof library, { input, expected, compare }: Case): boolean {
  let actual: any;
  try { actual = answer(implementation, input); } catch { return false; }
  if (compare === 'exact') return isDeepStrictEqual(structuredClone(actual), expected);
  return Object.entries(expected).every(([name, value]) => isDeepStrictEqual(actual[name] ?? null, value));
}

test('the cases in scope are the 37 that were derived independently', () => {
  const derived = json('preview-inputs.json').inputs as Pick<Case, 'id' | 'input'>[];
  assert.equal(new Set(cases.map(({ id }) => id)).size, cases.length);
  assert.equal(inScope.length, 37);
  const order = (a: { id: string }, b: { id: string }) => a.id < b.id ? -1 : 1;
  assert.ok(isDeepStrictEqual(inScope.map(({ id, input }) => ({ id, input })).sort(order), derived.map(({ id, input }) => ({ id, input })).sort(order)), 'The inputs differ.');
  assert.ok(inScope.every(({ compare, expected }) => (compare === 'exact' || compare === 'contains') && Object.keys(expected).length > 0));
});

test('every case has one scenario', () => {
  const tags = readdirSync(join(root, 'features')).flatMap(name => [...readFileSync(join(root, 'features', name), 'utf8').matchAll(/@case:(\S+)/g)].map(match => match[1]));
  assert.deepEqual(tags.sort(), cases.map(({ id }) => id).sort());
});

for (const shared of inScope) test(shared.id, () => assert.ok(passes(library, shared), `${shared.id} differs from its expected answer.`));

const known = "const version = value.members.get('version');";
const wrong: Record<string, [file: string, from: string, to: string][]> = {
  'UI-NC-01': [['layout.ts', known, 'return { layout: { version: 1, sections: [] }, problem: null };']],
  'UI-NC-02': [['layout.ts', 'const value = readJson(text);', "const value = null; return refuse({ reason: 'malformed-layout' });"]],
  'UI-NC-03': [['layout.ts', known, `if (!hasOnly(value, 'version', 'sections')) return refuse({ reason: 'malformed-layout' }); ${known}`]],
  'UI-NC-04': [['layout.ts', "return refuse({ reason: 'unknown-component', index });", 'continue;']],
  'UI-NC-05': [['layout.ts', '!Object.hasOwn(components, component.value)', '({ ...components })[component.value] === undefined']],
  'UI-NC-06': [['layout.ts', "{ reason: 'unknown-component', index }", "{ reason: 'unknown-component', index, value: component.value }"], ['layout.ts', "{ reason: 'unknown-binding', index }", "{ reason: 'unknown-binding', index, value: binding.value }"]],
  'UI-NC-07': [['layout.ts', 'const seen = new Set<string>();', "const seen = new Set<string>(); if (!proposed.items.some(item => item.kind === 'object' && required({ component: item.members.get('component')?.value } as any))) return refuse({ reason: 'required-section-missing' });"]],
  'UI-NC-08': [['layout.ts', "const component = section.members.get('component')!", "const component = { ...section.members.get('component')! } as any; component.value = component.value?.normalize('NFC').toLowerCase(); const same = component"]],
  'UI-NC-09': [['json.ts', 'const name = string();', 'const name = string().toLowerCase();']],
  'UI-NC-10': [['json.ts', 'if (members.has(name)) repeated = true;', '']],
  'UI-NC-11': [['layout.ts', 'maximumSections = 12', 'maximumSections = 11']],
  'UI-NC-12': [['layout.ts', 'maximumSections = 12', 'maximumSections = 13']],
};

const controls = (json('controls.json').controls as { id: string; mustFail: string[] }[]).filter(({ mustFail }) => mustFail.some(id => inScope.some(shared => shared.id === id)));
test('every wrong implementation of a layout check is built here', () => assert.deepEqual(controls.map(({ id }) => id).sort(), Object.keys(wrong).sort()));

const folder = mkdtempSync(join(tmpdir(), 'adaptive-ui-controls-'));
after(() => rmSync(folder, { recursive: true }));
writeFileSync(join(folder, 'package.json'), '{ "type": "module" }');

for (const { id, mustFail } of controls) {
  cpSync(join(root, 'src'), join(folder, id), { recursive: true });
  for (const [file, from, to] of wrong[id] ?? []) {
    const path = join(folder, id, file), source = readFileSync(path, 'utf8');
    assert.equal(source.split(from).length, 2, `${id} no longer matches ${file}.`);
    writeFileSync(path, source.replace(from, () => to));
  }
  const implementation = await import(pathToFileURL(join(folder, id, 'index.ts')).href) as typeof library;
  test(`${id} still passes another case`, () => assert.ok(inScope.some(shared => passes(implementation, shared)), 'It fails everything, so it shows nothing.'));
  for (const name of mustFail) test(`${id} fails ${name}`, () => {
    const shared = inScope.find(shared => shared.id === name);
    assert.ok(shared, `${name} is missing.`);
    assert.ok(!passes(implementation, shared), `${id} passes ${name}.`);
  });
}
