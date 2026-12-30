// The demo's scenarios (features/order-desk.feature), and the quickstart as the readme prints it.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkFigure, checkLayoutText, readCatalog, type FigureCheck } from '@protabyte/adaptive-ui';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { data, feed, replies } from '../examples/data.ts';
import { act, definition, screen } from '../examples/desk.ts';

const root = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const run = (file: string) => execFileSync(process.execPath, [file], { cwd: root, encoding: 'utf8' });
const compiled: string = new URL('examples/out/react.js', root).href;
const { OrderDesk } = await import(compiled);

const tested = new Set<string>();
const scenario = (name: string, body: () => void) => { tested.add(name); test(name, body); };

const named = (reply: string, title: string) => screen(reply).contents.find(item => item.title === title) as any;
const week = replies['How was our week?'];
/** Everything the application learns while it opens a proposal. */
function learn(reply: string) {
  const answers: [binding: string, answer: FigureCheck][] = [], { checked, contents } = screen(reply, (binding, answer) => answers.push([binding, answer]));
  return { answers, checked, contents };
}

scenario('One proposal gives the same screen in every host', () => {
  const printed = run('examples/console.ts').split(/^> .+\n/m).slice(1);
  for (const [index, reply] of Object.values(replies).entries()) {
    const react = renderToStaticMarkup(createElement(OrderDesk, { reply, ask() {} })).replaceAll('&#x27;', "'"), { contents } = screen(reply);
    let inReact = 0, inConsole = 0;
    for (const item of contents) {
      assert.notEqual(item.kind, 'failed');
      inReact = react.indexOf(`<h2>${item.title}</h2>`, inReact);
      inConsole = printed[index].indexOf(item.title, inConsole);
      assert.ok(inReact >= 0 && inConsole >= 0, item.title);
      for (const { shown, standing } of 'shown' in item ? [item] : 'bars' in item ? item.bars : [])
        for (const words of [shown, standing]) assert.ok(react.includes(words, inReact) && printed[index].includes(words, inConsole), words);
    }
  }
});

scenario('A proposal with one invented section is refused whole', () => {
  const { checked, contents } = screen(replies['Invents a section']);
  assert.deepEqual(checked, { layout: null, problem: { reason: 'unknown-component', index: 1 } });
  assert.deepEqual(contents.map(item => item.title), ['Late orders', 'Orders at risk']);
});

scenario('A day without a file is not a zero', () => {
  const wednesday = named(week, 'Orders shipped by day').bars[2];
  assert.deepEqual(wednesday, { label: 'Wed', shown: 'Missing', standing: '', size: null });
});

scenario('A figure in another unit is not shown', () => {
  feed.fillRateUnit = 'ratio';
  try {
    const { answers, contents } = learn(week);
    assert.equal(named(week, 'Fill rate').shown, 'Unavailable');
    assert.ok(!JSON.stringify([contents, answers]).includes('0.935'));
    assert.equal(contents.length, 5);
    assert.deepEqual(answers.filter(([, answer]) => answer.problem), [['fill-rate', { figure: null, problem: 'unit-mismatch' }]]);
  } finally { feed.fillRateUnit = 'percent'; }
});

scenario('The application receives what both checks answered', () => {
  const { answers, checked } = learn(week), catalog = readCatalog(definition);
  assert.deepEqual(checked, checkLayoutText(week, catalog, () => true));
  const metrics = ['fill-rate', 'return-rate', 'back-orders', 'margin'], days = data['shipped-by-day']() as { figure: unknown }[];
  assert.deepEqual(answers, [
    ...metrics.map(binding => [binding, checkFigure(data[binding](), catalog, { component: 'metric', binding })]),
    ...days.map(({ figure }) => ['shipped-by-day', checkFigure(figure, catalog, { component: 'chart', binding: 'shipped-by-day' })]),
  ]);
  assert.deepEqual(answers[3], ['margin', { figure: { state: 'withheld', reason: 'Managers only.' }, problem: null }]);
  assert.deepEqual(learn(replies['Writes its own figure']).checked, { layout: null, problem: { reason: 'malformed-section', index: 0 } });
});

scenario('A figure that may be out of date says so', () => {
  const { shown, standing } = named(week, 'Back orders');
  assert.deepEqual([shown, standing], ['0 orders', 'Out of date: stock was recounted later']);
});

scenario('A section that fails leaves the others standing', () => {
  const note = data['shift-note'];
  data['shift-note'] = () => { throw new Error('secret path'); };
  try {
    const { contents } = screen(replies['Hand over the shift']);
    assert.deepEqual(contents.map(item => item.kind), ['failed', 'metric', 'timeline', 'form']);
    assert.ok(!JSON.stringify(contents).includes('secret'));
  } finally { data['shift-note'] = note; }
});

scenario('A visible button is not permission', () => {
  assert.equal(named(replies['What needs me first?'], 'Refund for A-1042').kind, 'panel');
  assert.match(act({ may: [] }, 'request-refund', {}), /permission.+Nothing was changed/);
  assert.match(act({ may: ['request-refund'] }, 'request-refund', {}), /sent for approval/);
});

test('every scenario of the demo has a test', () => {
  const written = [...read('features/order-desk.feature').matchAll(/Scenario: (.+)/g)].map(match => match[1]);
  assert.deepEqual([...tested].sort(), written.sort());
});

const readme = read(existsSync(new URL('release/README.md', root)) ? 'release/README.md' : 'README.md');

test('every link in the readme leads to a file of the package', () => {
  const { files } = JSON.parse(read('package.json')), links = [...readme.matchAll(/\]\((?!https:|#)([^)#]+)/g)].map(match => match[1]);
  assert.ok(links.length > 0);
  for (const link of links) assert.ok(files.includes(link), link);
});

test('the quickstart does what its comments say', () => {
  assert.equal(run('examples/quickstart.ts'), "[ 'fill-rate', 'orders-at-risk' ]\n{ figure: null, problem: 'unit-mismatch' }\n");
  assert.ok(readme.includes(read('examples/quickstart.ts').trim()), 'The readme shows another quickstart.');
});
