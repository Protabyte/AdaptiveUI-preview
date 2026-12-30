import { checkFigure, checkLayoutText, readCatalog, type FigureCheck, type LayoutCheck, type Section, type Standing } from '@protabyte/adaptive-ui';
import { source } from './data.ts';

// 1. What a screen may contain. The model is given these names and nothing else.
export const definition = {
  version: 1, revision: '2026-01',
  components: {
    metric:   { 'late-orders': { unit: 'order' }, 'back-orders': { unit: 'order' }, 'fill-rate': { unit: 'percent' },
                'return-rate': { unit: 'percent' }, 'margin': { unit: 'percent' } },
    status:   { 'carrier-feed': {} },
    chart:    { 'shipped-by-day': { unit: 'order' } },
    table:    { 'orders-at-risk': {} },
    list:     { 'next-steps': {} },
    timeline: { 'order-history': {} },
    note:     { 'shift-note': {} },
    form:     { 'count-stock': {} },
    panel:    { 'request-refund': {} },
  },
};
const catalog = readCatalog(definition);

// 2. What each component needs in order to be drawn. Every host below draws these nine.
type Card = { title: string; shown: string; standing: string; note: string };
export type Content =
  | ({ kind: 'metric' } & Card)
  | ({ kind: 'status' } & Card)
  | { kind: 'chart'; title: string; bars: { label: string; shown: string; standing: string; size: number | null }[] }
  | { kind: 'table'; title: string; columns: string[]; rows: string[][] }
  | { kind: 'list'; title: string; items: string[] }
  | { kind: 'timeline'; title: string; events: { when: string; what: string }[] }
  | { kind: 'note'; title: string; text: string }
  | { kind: 'form'; title: string; action: string; fields: { name: string; label: string }[]; submit: string }
  | { kind: 'panel'; title: string; action: string; text: string; submit: string }
  | { kind: 'failed'; title: string };
export type Draw<Out> = { [K in Content['kind']]: (content: Extract<Content, { kind: K }>) => Out };

const titles: Record<string, string> = {
  'late-orders': 'Late orders', 'back-orders': 'Back orders', 'fill-rate': 'Fill rate', 'return-rate': 'Return rate',
  'margin': 'Margin', 'carrier-feed': 'Carrier feed', 'shipped-by-day': 'Orders shipped by day', 'orders-at-risk': 'Orders at risk',
  'next-steps': 'Next steps', 'order-history': 'Order A-1042', 'shift-note': 'Note from the night shift',
  'count-stock': 'Count stock', 'request-refund': 'Refund for A-1042',
};
const absent = { 'missing': 'Missing', 'not-applicable': 'Not applicable', 'not-yet-known': 'Not yet known',
                 'inconclusive': 'Inconclusive', 'withheld': 'Withheld', 'unavailable': 'Unavailable' };
const outdated = { stale: 'Out of date', challenged: 'Challenged', superseded: 'Superseded', withdrawn: 'Withdrawn' };
const units: Record<string, (amount: string) => string> = {
  order: amount => `${amount} ${amount === '1' ? 'order' : 'orders'}`, percent: amount => `${amount}%`,
};

const words = (standing: Standing) => standing === 'current' ? '' : standing === 'not-recorded' ? 'The source does not say whether this is current'
  : `${outdated[standing.state]}: ${standing.reason}`;

// 3. The library decides what may be shown. The application chooses the words. It can pass each answer on to its developers:
//    a refusal is safe to log, but an accepted answer holds the figure itself, so treat it like your data.
type Report = (binding: string, answer: FigureCheck) => void;
function card(section: Section, supplied: unknown, report: Report): Card & { amount: number | null } {
  const title = titles[section.binding], answer = checkFigure(supplied, catalog, section), { figure } = answer;
  report(section.binding, answer);
  if (!figure) return { title, shown: 'Unavailable', standing: '', note: 'This figure could not be checked.', amount: null };
  if (figure.state !== 'value') return { title, shown: figure.label ?? absent[figure.state], standing: '', note: figure.reason ?? '', amount: null };
  const { quantity, text, basis, standing } = figure;
  return { title, shown: quantity ? units[quantity.unit](quantity.amount) : text, standing: words(standing), note: basis, amount: quantity ? Number(quantity.amount) : null };
}

function content(section: Section, report: Report): Content {
  const kind = section.component as Exclude<Content['kind'], 'failed'>, supplied = source(section.binding), title = titles[section.binding];
  if (kind === 'metric' || kind === 'status') return { kind, ...card(section, supplied, report) };
  if (kind === 'chart') {
    const days = (supplied as { label: string; figure: unknown }[]).map(day => ({ label: day.label, ...card(section, day.figure, report) }));
    const most = Math.max(...days.map(day => day.amount ?? 0), 1);
    return { kind, title, bars: days.map(day => ({ label: day.label, shown: day.shown, standing: day.standing, size: day.amount === null ? null : day.amount / most })) };
  }
  return { kind, title, ...supplied };
}

// 4. A refused reply gives the usual screen. A section that fails leaves the others standing.
const usual: Section[] = [{ component: 'metric', binding: 'late-orders' }, { component: 'table', binding: 'orders-at-risk' }];

export function screen(reply: string, report: Report = () => {}): { contents: Content[]; checked: LayoutCheck } {
  const checked = checkLayoutText(reply, catalog, section => section.component === 'metric');
  return { checked, contents: (checked.layout?.sections ?? usual).map(section => {
    try { return content(section, report); } catch { return { kind: 'failed', title: titles[section.binding] }; }
  }) };
}

// 5. The server decides every request. What the screen shows has no say in it.
export function act(user: { may: string[] }, action: string, values: Record<string, string>): string {
  if (!user.may.includes(action)) return 'You don’t have permission to do that. Nothing was changed.';
  if (action === 'request-refund') return 'Refund for A-1042 sent for approval.';
  if (action === 'count-stock') return /^\d{1,6}$/.test(values.quantity ?? '') ? `Count of ${values.quantity} saved.` : 'Enter the count as a whole number.';
  return 'Unknown request. Nothing was changed.';
}
