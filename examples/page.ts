import './web.ts';
import type { Checked, OrderDesk } from './web.ts';
import { act } from './desk.ts';
import { feed, replies } from './data.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const desk = document.querySelector('order-desk') as OrderDesk, reply = $<HTMLTextAreaElement>('reply');
const allowed = $<HTMLInputElement>('allowed'), ratio = $<HTMLInputElement>('ratio');

desk.addEventListener('checked', event => {
  const { layout, figures } = (event as CustomEvent<Checked>).detail, { problem } = layout;
  $('verdict').dataset.state = problem ? 'refused' : 'accepted';
  $('verdict').textContent = problem ? `Refused: ${problem.reason}${'index' in problem ? ` at section ${problem.index + 1}` : ''}. Your usual screen is shown instead.`
    : 'Accepted. The screen follows the proposal.';
  $('layout').textContent = JSON.stringify(layout, null, 2);
  const refused = figures.filter(({ answer }) => answer.problem).map(({ binding }) => binding);
  $('count').textContent = `${figures.length} ${figures.length === 1 ? 'figure' : 'figures'} checked. Refused: ${refused.join(', ') || 'none'}.`;
  $('figures').textContent = figures.map(({ binding, answer }) => `// ${binding}\n${JSON.stringify(answer, null, 2)}`).join('\n\n');
  $('answer').textContent = '';
});
const show = () => { desk.reply = reply.value; };
const press = (pressed?: Element) => { for (const button of document.querySelectorAll('.pick button')) button.setAttribute('aria-pressed', String(button === pressed)); };

for (const [index, name] of Object.keys(replies).entries()) {
  const button = Object.assign(document.createElement('button'), { textContent: name, type: 'button' });
  button.onclick = () => { reply.value = replies[name]; press(button); show(); };
  $(index < 3 ? 'good' : 'bad').append(button);
}
reply.oninput = () => { press(); show(); };
ratio.onchange = () => { feed.fillRateUnit = ratio.checked ? 'ratio' : 'percent'; show(); };
desk.addEventListener('ask', event => {
  const { action, values } = (event as CustomEvent).detail;
  $('answer').textContent = `Server: ${act({ may: allowed.checked ? ['request-refund', 'count-stock'] : [] }, action, values)}`;
});
document.querySelector<HTMLButtonElement>('#good button')!.click();
