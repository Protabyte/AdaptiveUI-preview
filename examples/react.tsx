import type { FormEvent, ReactNode } from 'react';
import { screen, type Content, type Draw } from './desk.ts';

type Ask = (action: string, values: Record<string, string>) => void;
const Box = ({ kind, title, children }: { kind: string; title: string; children: ReactNode }) => <section className={kind}><h2>{title}</h2>{children}</section>;

const Figure = (c: Extract<Content, { shown: string }>) =>
  <Box {...c}><strong>{c.shown}</strong>{c.standing && <em>{c.standing}</em>}<p>{c.note}</p></Box>;

const draw = (ask: Ask): Draw<ReactNode> => {
  const send = (action: string) => (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    ask(action, Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>);
  };
  return {
    metric: Figure,
    status: Figure,
    chart: c => <Box {...c}><ul>{c.bars.map(bar => <li key={bar.label}><span>{bar.label}</span>
      <div><i style={{ width: `${(bar.size ?? 0) * 100}%` }} /><b>{bar.shown}{bar.standing && ` (${bar.standing})`}</b></div></li>)}</ul></Box>,
    table: c => <Box {...c}><table><thead><tr>{c.columns.map(name => <th key={name} scope="col">{name}</th>)}</tr></thead>
      <tbody>{c.rows.map(row => <tr key={row[0]}>{row.map((cell, i) => <td key={i}>{cell}</td>)}</tr>)}</tbody></table></Box>,
    list: c => <Box {...c}><ul>{c.items.map(item => <li key={item}>{item}</li>)}</ul></Box>,
    timeline: c => <Box {...c}><ol>{c.events.map(event => <li key={event.when}><span>{event.when}</span> {event.what}</li>)}</ol></Box>,
    note: c => <Box {...c}><p>{c.text}</p></Box>,
    form: c => <Box {...c}><form onSubmit={send(c.action)}>{c.fields.map(field =>
      <label key={field.name}>{field.label}<input name={field.name} inputMode="numeric" /></label>)}<button>{c.submit}</button></form></Box>,
    panel: c => <Box {...c}><p>{c.text}</p><form onSubmit={send(c.action)}><button>{c.submit}</button></form></Box>,
    failed: c => <p role="alert">{c.title} could not be shown.</p>,
  };
};

export function OrderDesk({ reply, ask }: { reply: string; ask: Ask }) {
  const drawings = draw(ask);
  return screen(reply).contents.map(item => <div key={item.title}>{(drawings[item.kind] as (c: Content) => ReactNode)(item)}</div>);
}
