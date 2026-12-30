// Shows that test/run.ts fails when a required test did not run, or ran in a way that shows nothing.
// Each copy of this repository is changed in one way. Its run must fail and say what is wrong. `--list` prints every result.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

type Edit = (copy: string) => void;
const text = (file: string, from: string, to: string): Edit => copy => {
  const source = readFileSync(join(copy, file), 'utf8');
  assert.equal(source.split(from).length, 2, `This check no longer matches ${file}: ${from}`);
  writeFileSync(join(copy, file), source.replace(from, () => to));
};
type Item = { id: string; mustFail: string[] };
const item = (list: Item[], id: string) => list.find(item => item.id === id) ?? assert.fail(`${id} is not in the list.`);
const json = (file: string, list: string, change: (list: Item[]) => Item[]): Edit => copy => {
  const all = JSON.parse(readFileSync(join(copy, file), 'utf8'));
  writeFileSync(join(copy, file), JSON.stringify({ ...all, [list]: change(all[list]) }));
};
const lacks = (file: string, list: string, id: string) => json(file, list, items => items.filter(other => other !== item(items, id)));
const twice = (file: string, list: string, id: string) => json(file, list, items => [...items, item(items, id)]);

const suite = 'test/conformance.test.ts', each = 'for (const shared of inScope)', compare = 'for (const name of mustFail) test(';
const cases = (registered: string) => text(suite, `${each} test(shared.id,`, registered);
const broken = text(suite, 'assert.ok(passes(library, shared)', "assert.ok(shared.id !== 'UI-31' && passes(library, shared)");
const names = "test('names are not normalized (UI-R014)', () => {", required = 'test/required.txt', controls = 'conformance/controls.json';
const quick = text('test/run.ts', 'second = 1000', 'second = 100');

const tries: [change: string, says: string, ...Edit[]][] = [
  // UI-31 is a layout case and UI-66 a quantity case.
  ...['UI-31', 'UI-66'].flatMap((id): typeof tries => [
    [`${id} is skipped with an option`, `${id}: passed without showing anything (skip)`, cases(`${each} test(shared.id, { skip: shared.id === '${id}' },`)],
    [`${id} is skipped with test.skip`, `${id}: passed without showing anything (skip)`, cases(`${each} (shared.id === '${id}' ? test.skip : test)(shared.id,`)],
    [`${id} is left out`, `${id}: did not run`, cases(`${each} if (shared.id !== '${id}') test(shared.id,`)],
    [`${id} runs twice`, `${id}: ran 2 times`, cases(`${each} for (const _ of shared.id === '${id}' ? [1, 2] : [1]) test(shared.id,`)],
    [`${id} is not in cases.json`, `${id}: did not run`, lacks('conformance/cases.json', 'cases', id)],
    [`${id} is in cases.json twice`, `${id}: ran 2 times`, twice('conformance/cases.json', 'cases', id)],
    [`${id} is not in preview-inputs.json`, 'derived independently: failed', lacks('conformance/preview-inputs.json', 'inputs', id)],
    [`${id} is in preview-inputs.json twice`, 'derived independently: failed', twice('conformance/preview-inputs.json', 'inputs', id)],
  ]),
  ['a case is marked as to do', 'UI-31: passed without showing anything (todo)', cases(`${each} test(shared.id, { todo: shared.id === 'UI-31' },`)],
  ['a wrong answer', 'UI-31: failed', broken],
  ['a wrong answer is marked as expected', 'UI-31: passed without showing anything (expectFailure)', broken, cases(`${each} test(shared.id, { expectFailure: shared.id === 'UI-31' },`)],
  ['a group without tests has the name of a case', 'UI-31: passed without showing anything (suite)', cases(`${each} if (shared.id === 'UI-31') test.suite(shared.id); else test(shared.id,`)],

  ['the file with the shared cases is deleted', 'UI-31: did not run', copy => rmSync(join(copy, suite))],
  ['the file with the shared cases is renamed', 'UI-31: did not run', copy => renameSync(join(copy, suite), join(copy, 'test/conformance.ts'))],
  ['the runner passes over that file', 'UI-31: did not run', text('test/run.ts', "name.endsWith('.test.ts')", "name.endsWith('.test.ts') && !name.startsWith('conformance')")],
  ['the runner finds no file', 'UI-31: did not run', text('test/run.ts', "'.test.ts'", "'.none'")],

  ['all wrong versions are skipped', 'UI-NC-05 fails UI-19: passed without showing anything (skip)', text(suite, 'test(`${id} still', 'test.skip(`${id} still'), text(suite, compare, compare.replace('test(', 'test.skip('))],
  ['all wrong versions are left out', 'UI-NC-05 fails UI-19: did not run', text(suite, 'of controls) {', 'of [] as typeof controls) {')],
  ['one wrong version is left out', 'UI-NC-05 fails UI-19: did not run', text(suite, 'of controls) {', "of controls.filter(({ id }) => id !== 'UI-NC-05')) {")],
  ['one wrong version is corrected', 'UI-NC-05 fails UI-19: failed', text(suite, "'({ ...components })[component.value] === undefined'", "'!Object.hasOwn(components, component.value)'")],
  ['one wrong version is not in controls.json', 'UI-NC-05 fails UI-19: did not run', lacks(controls, 'controls', 'UI-NC-05')],
  ['one wrong version is in controls.json twice', 'UI-NC-05 fails UI-19: ran 2 times', twice(controls, 'controls', 'UI-NC-05')],
  ['one comparison is left out', 'UI-NC-10 fails UI-30: did not run', text(suite, compare, compare.replace('test(', "if (name !== 'UI-30') test("))],
  ['one comparison runs twice', 'UI-NC-10 fails UI-30: ran 2 times', text(suite, compare, compare.replace('test(', "for (const _ of name === 'UI-30' ? [1, 2] : [1]) test("))],
  ['one comparison is not in controls.json', 'UI-NC-10 fails UI-30: did not run', json(controls, 'controls', items => items.map(other => other === item(items, 'UI-NC-10') ? { ...other, mustFail: other.mustFail.filter(id => id !== 'UI-30') } : other))],

  ['a test is cancelled', 'UI-R014): failed', text('test/layout.test.ts', names, names.replace('() =>', '{ signal: AbortSignal.abort() }, () =>'))],
  ['a test never finishes', 'UI-R014): failed. test timed out', quick, text('test/layout.test.ts', names, `${names.replace('() =>', 'async () =>')} await new Promise(() => {});`)],
  ['a test leaves its process open', 'layout.test.ts: failed', quick, text('test/layout.test.ts', names, `${names} setInterval(() => {}, 1000);`)],
  ['a test file ends early', 'UI-NC-12 fails UI-09: did not run', text(suite, compare, `if (id === 'UI-NC-12') process.exit(0); ${compare}`)],
  ['a test file is killed', 'UI-NC-12 fails UI-09: did not run', text(suite, compare, `if (id === 'UI-NC-12') process.kill(process.pid, 'SIGKILL'); ${compare}`)],
  ['the whole run is killed', '', text(suite, compare, `if (id === 'UI-NC-12') process.kill(process.ppid, 'SIGKILL'); ${compare}`)],
  ['a test of the library is left out', 'UI-R108): did not run', text('test/figure.test.ts', "test('a unit must match", "if (false) test('a unit must match")],

  ['the required list lacks a case', 'UI-31: passed. It is not in', text(required, '\nUI-31\n', '\n')],
  ['the required list names a case twice', 'names a test twice', text(required, '\nUI-31\n', '\nUI-31\nUI-31\n')],
  ['the required list names a case that does not exist', 'UI-999: did not run', text(required, '\nUI-31\n', '\nUI-31\nUI-999\n')],
  ['the required list is empty', 'is empty', copy => writeFileSync(join(copy, required), '')],
  ['the required list is gone', 'required.txt', copy => rmSync(join(copy, required))],
];

const root = join(import.meta.dirname, '..'), folder = mkdtempSync(join(tmpdir(), 'adaptive-ui-run-'));
/** The installed packages are in this folder or in one above it, where Node also looks. */
const installed = (at: string): string => existsSync(join(at, 'node_modules')) || at === dirname(at) ? join(at, 'node_modules') : installed(dirname(at));
function copyTo(name: string): string {
  const copy = join(folder, name), linked = 'node_modules';
  for (const entry of readdirSync(root)) if (!entry.startsWith('.') && entry !== linked) cpSync(join(root, entry), join(copy, entry), { recursive: true });
  symlinkSync(installed(root), join(copy, linked), 'junction');
  mkdirSync(join(copy, 'tmp'));
  return copy;
}
const run = (copy: string) => new Promise<{ exit: unknown; said: string }>(resolve => {
  const tmp = join(copy, 'tmp'), env = { ...process.env, TMPDIR: tmp, TMP: tmp, TEMP: tmp };
  execFile(process.execPath, [join('test', 'run.ts')], { cwd: copy, env }, (error, _, said) => resolve({ exit: error ? error.code ?? error.signal : 0, said }));
});
const results: string[] = [];
async function mustFail(copy: string, [change, says, ...edits]: typeof tries[number]) {
  for (const edit of edits) edit(copy);
  const { exit, said } = await run(copy);
  results.push(`exit ${exit}: ${change}`);
  assert.notEqual(exit, 0, `The run does not notice this: ${change}`);
  assert.ok(said.includes(says), `${change}: expected "${says}" in\n${said.slice(0, 600)}`);
}

try {
  // A complete run passes. An incomplete one after it, in the same folder, does not live on that result.
  const again = copyTo('again');
  assert.deepEqual(await run(again), { exit: 0, said: '' }, 'The unchanged copy must pass.');
  await mustFail(again, ['a complete run is followed by an incomplete one', 'UI-31: did not run', cases(`${each} if (shared.id !== 'UI-31') test(shared.id,`)]);

  const waiting = tries.entries(), few = Math.max(1, Math.floor(availableParallelism() / 4)); // each run starts several processes
  await Promise.all(Array.from({ length: few }, async () => { for (const [index, change] of waiting) await mustFail(copyTo(String(index)), change); }));
  if (process.argv.includes('--list')) console.log(results.sort().join('\n'));
  console.log(`The run notices all ${results.length} ways to hide or break a test.`);
} finally {
  rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
}
