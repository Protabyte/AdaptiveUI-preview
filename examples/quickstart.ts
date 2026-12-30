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
