// The server side: check a recorded model reply and print the screen. `--schema` prints what a model would be given instead.
import { definition, screen, type Content, type Draw } from './desk.ts';
import { replies } from './data.ts';
import { schema } from './schema.ts';

const line = (a: string, b: string, c = '') => `${a.padEnd(15)}${b.padEnd(13)}${c}`.trimEnd();
const figure = (c: { title: string; shown: string; note: string; standing: string }) => [line(c.title, c.shown, c.note), ...c.standing ? [line('', c.standing)] : []];
const draw: Draw<string[]> = {
  metric: figure,
  status: figure,
  chart: c => [c.title, ...c.bars.map(bar => `  ${bar.label}  ${bar.size === null ? '' : '█'.repeat(Math.round(bar.size * 20)) + ' '}${bar.shown}${bar.standing && ` (${bar.standing})`}`)],
  table: c => [c.title, ...[c.columns, ...c.rows].map(row => '  ' + row.map(cell => cell.padEnd(12)).join('').trimEnd())],
  list: c => [c.title, ...c.items.map(item => `  - ${item}`)],
  timeline: c => [c.title, ...c.events.map(event => `  ${event.when}  ${event.what}`)],
  note: c => [c.title, `  ${c.text}`],
  form: c => [c.title, `  Run: desk ${c.action} ${c.fields.map(field => `--${field.name} <${field.label}>`).join(' ')}`],
  panel: c => [c.title, `  ${c.text}`, `  Run: desk ${c.action}`],
  failed: c => [`${c.title} could not be shown.`],
};

if (process.argv.includes('--schema')) console.log(JSON.stringify(schema(definition), null, 2));
else for (const [asked, reply] of Object.entries(replies)) {
  const { contents, checked: { problem } } = screen(reply, (binding, { problem }) => { if (problem) console.error(`${binding}: ${problem}`); });
  console.log(`> ${asked}`);
  if (problem) console.log(`Proposal refused: ${problem.reason}${'index' in problem ? ` at section ${problem.index + 1}` : ''}. Showing the usual screen.`);
  for (const item of contents) console.log((draw[item.kind] as (c: Content) => string[])(item).join('\n'));
  console.log();
}
