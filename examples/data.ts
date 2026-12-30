// Fictional data. A real host reads this on its server, for this reader only.
const origin = { standing: 'current', provenance: { kind: 'calculated', method: 'order-desk', version: '3', at: '2026-01-12', limits: [] } };
const count = (amount: string, basis: string, unit = 'order') => ({ state: 'value', quantity: { amount, unit }, basis, ...origin });
export const feed = { fillRateUnit: 'percent' };

export const data: Record<string, () => any> = {
  'late-orders': () => count('7', 'Due before today and not shipped'),
  'back-orders': () => ({ ...count('0', 'Waiting for stock'), standing: { state: 'stale', reason: 'stock was recounted later' } }),
  'fill-rate': () => feed.fillRateUnit === 'percent' ? count('93.50', 'Last 7 days', 'percent') : count('0.935', 'Last 7 days', 'ratio'),
  'return-rate': () => ({ state: 'missing', reason: 'Monday’s returns file has not arrived.' }),
  'margin': () => ({ state: 'withheld', reason: 'Managers only.' }),
  'carrier-feed': () => ({ state: 'value', text: 'Delayed', basis: 'Last update 42 minutes ago', ...origin, standing: 'not-recorded' }),
  'shipped-by-day': () => [['Mon', '118'], ['Tue', '131'], ['Wed', null], ['Thu', '96'], ['Fri', '142']].map(([label, amount]) =>
    ({ label, figure: amount ? count(amount, 'Shipped') : { state: 'missing', reason: 'No file for this day.' } })),
  'orders-at-risk': () => ({ columns: ['Order', 'Due', 'Waiting for'], rows: [['A-1042', 'Yesterday', 'Carrier'], ['A-1057', 'Today', 'Payment']] }),
  'next-steps': () => ({ items: ['Call the carrier about A-1042', 'Confirm payment for A-1057'] }),
  'order-history': () => ({ events: [{ when: 'Fri 09:10', what: 'Order placed' }, { when: 'Sat 14:30', what: 'Packed' }, { when: 'Mon 08:05', what: 'Carrier missed the pickup' }] }),
  'shift-note': () => ({ text: 'Dock 2 is closed until noon. Use dock 3 for outgoing orders.' }),
  'count-stock': () => ({ action: 'count-stock', fields: [{ name: 'quantity', label: 'Boxes on shelf B4' }], submit: 'Save count' }),
  'request-refund': () => ({ action: 'request-refund', text: 'The customer asked for their money back.', submit: 'Request refund' }),
};
export const source = (binding: string) => data[binding]();

const layout = (...sections: [string, string, object?][]) =>
  JSON.stringify({ version: 1, sections: sections.map(([component, binding, more]) => ({ component, binding, ...more })) }, null, 2);
export const replies: Record<string, string> = {
  'What needs me first?': layout(['metric', 'late-orders'], ['status', 'carrier-feed'], ['table', 'orders-at-risk'], ['list', 'next-steps'], ['panel', 'request-refund']),
  'How was our week?': layout(['metric', 'fill-rate'], ['metric', 'return-rate'], ['metric', 'back-orders'], ['metric', 'margin'], ['chart', 'shipped-by-day']),
  'Hand over the shift': layout(['note', 'shift-note'], ['metric', 'late-orders'], ['timeline', 'order-history'], ['form', 'count-stock']),
  'Invents a section': layout(['metric', 'late-orders'], ['script', 'late-orders']),
  'Writes its own figure': layout(['metric', 'fill-rate', { text: '99%' }]),
  'Names a section twice': '{\n  "version": 1,\n  "sections": [\n    { "component": "script", "component": "metric", "binding": "late-orders" }\n  ]\n}',
  'Comes from a newer format': '{ "version": 2, "sections": [], "theme": "dark" }',
};
