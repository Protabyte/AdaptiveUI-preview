// Runs the tests, records every one that finished, and compares the record with test/required.txt.
// Node's exit code is not enough: it is also zero when a test is skipped, left out or never found.
// The record exists only in memory, so an earlier run can never stand in for this one.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { run } from 'node:test';

process.exitCode = 1; // until the record is complete
const here = import.meta.dirname, second = 1000;
const required = readFileSync(join(here, 'required.txt'), 'utf8').split(/\r?\n/).filter(Boolean);
const files = readdirSync(here).filter(name => name.endsWith('.test.ts')).map(name => join(here, name));

const record = new Map<string, string[]>();
const note = (name: string, outcome: string) => { record.set(name, [...record.get(name) ?? [], outcome]); };

// The first limit fails a test that hangs. The second stops a process that stays open.
const stream = run({ files, concurrency: true, timeout: 30 * second, signal: AbortSignal.timeout(60 * second) });
stream.on('test:pass', ({ name, details, ...marks }) => {
  const mark = details.type === 'suite' ? 'suite' : ['skip', 'todo', 'expectFailure'].find(mark => Object(marks)[mark] !== undefined);
  note(name, mark ? `passed without showing anything (${mark})` : 'passed');
});
stream.on('test:fail', ({ name, details: { error } }) => note(name, `failed. ${(error.cause as Error | undefined)?.message ?? error.message}`));
for await (const _ of stream); // to the end

const outcome = (name: string) => {
  const all = record.get(name) ?? ['did not run'];
  return all.length === 1 ? all[0] : `ran ${all.length} times: ${all.join('; ')}`;
};
const faults = required.filter(name => outcome(name) !== 'passed').map(name => `${name}: ${outcome(name)}`);
for (const name of [...record.keys()].sort()) if (!required.includes(name)) faults.push(`${name}: ${outcome(name)}. It is not in test/required.txt.`);
if (required.length === 0 || new Set(required).size !== required.length) faults.push('test/required.txt is empty or names a test twice.');

if (faults.length) console.error(faults.join('\n'));
else {
  const count = (names: RegExp) => required.filter(name => names.test(name)).length;
  console.log(`All ${required.length} required tests ran once and passed. ${count(/^UI-\d+$/)} are shared cases, and ${count(/^UI-NC-\d+ fails /)} show that ${count(/^UI-NC-\d+ still /)} wrong versions of the library fail them.`);
  process.exitCode = 0;
}
