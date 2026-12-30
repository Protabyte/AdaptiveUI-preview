import type { FigureCheck, LayoutCheck } from '@protabyte/adaptive-ui';
import { screen, type Content, type Draw } from './desk.ts';

function el(name: string, props: object, ...children: (Node | string)[]): HTMLElement {
  const node = Object.assign(document.createElement(name), props);
  node.append(...children);
  return node;
}
const box = (kind: string, title: string, ...children: (Node | string)[]) => el('section', { className: kind }, el('h2', {}, title), ...children);
const ask = (action: string) => (event: Event) => {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  const values = Object.fromEntries([...form.querySelectorAll('input')].map(input => [input.name, input.value]));
  form.dispatchEvent(new CustomEvent('ask', { bubbles: true, detail: { action, values } }));
};

const figure = (c: Extract<Content, { shown: string }>) =>
  box(c.kind, c.title, el('strong', {}, c.shown), ...c.standing ? [el('em', {}, c.standing)] : [], el('p', {}, c.note));

const draw: Draw<HTMLElement> = {
  metric: figure,
  status: figure,
  chart: c => box('chart', c.title, el('ul', {}, ...c.bars.map(bar => {
    const mark = el('i', {});
    mark.style.width = `${(bar.size ?? 0) * 100}%`;
    return el('li', {}, el('span', {}, bar.label), el('div', {}, mark, el('b', {}, bar.shown, bar.standing && ` (${bar.standing})`)));
  }))),
  table: c => box('table', c.title, el('table', {},
    el('thead', {}, el('tr', {}, ...c.columns.map(name => el('th', { scope: 'col' }, name)))),
    el('tbody', {}, ...c.rows.map(row => el('tr', {}, ...row.map(cell => el('td', {}, cell))))))),
  list: c => box('list', c.title, el('ul', {}, ...c.items.map(item => el('li', {}, item)))),
  timeline: c => box('timeline', c.title, el('ol', {}, ...c.events.map(event => el('li', {}, el('span', {}, event.when), ' ', event.what)))),
  note: c => box('note', c.title, el('p', {}, c.text)),
  form: c => box('form', c.title, el('form', { onsubmit: ask(c.action) },
    ...c.fields.map(field => el('label', {}, field.label, el('input', { name: field.name, inputMode: 'numeric' }))), el('button', {}, c.submit))),
  panel: c => box('panel', c.title, el('p', {}, c.text), el('form', { onsubmit: ask(c.action) }, el('button', {}, c.submit))),
  failed: c => el('p', { role: 'alert' }, `${c.title} could not be shown.`),
};

/** What both checks answered, for the page around the desk. */
export type Checked = { layout: LayoutCheck; figures: { binding: string; answer: FigureCheck }[] };

export class OrderDesk extends HTMLElement {
  set reply(text: string) {
    const figures: Checked['figures'] = [];
    const { contents, checked: layout } = screen(text, (binding, answer) => figures.push({ binding, answer }));
    this.dispatchEvent(new CustomEvent<Checked>('checked', { detail: { layout, figures } }));
    this.replaceChildren(...contents.map(item => (draw[item.kind] as (c: Content) => HTMLElement)(item)));
  }
}
customElements.define('order-desk', OrderDesk);
