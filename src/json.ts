import { SetupError } from './errors.ts';

/** A JSON value that keeps what JSON.parse loses: repeated names, and a number as it was written. */
export type Json =
  | { kind: 'object'; members: Map<string, Json>; repeated: boolean }
  | { kind: 'list'; items: Json[] }
  | { kind: 'text'; value: string }
  | { kind: 'number'; written: string }
  | { kind: 'other' };

declare const TextDecoder: new (label: string, options: { fatal: boolean; ignoreBOM: boolean }) => { decode(bytes: Uint8Array): string };

const deepest = 64;
const halfPair = /\p{Surrogate}/u;

/** The value in the text, or null if the text is unreadable (UI-R116, UI-R117). */
export function readJson(input: string | Uint8Array): Json | null {
  const text = typeof input === 'string' ? input : decode(input);
  // Before escapes are read: a raw half and an escaped half would otherwise join into a valid pair.
  if (text === null || halfPair.test(text)) return null;
  try {
    return parse(text);
  } catch (error) {
    if (error === unreadable) return null;
    throw error;
  }
}

function decode(input: unknown): string | null {
  if (!ArrayBuffer.isView(input) || (input as Uint8Array)[Symbol.toStringTag] !== 'Uint8Array') throw new SetupError('The layout must be text or a Uint8Array.');
  try {
    // ignoreBOM keeps a byte order mark in the text, where the parser refuses it.
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(new Uint8Array(input as Uint8Array));
  } catch {
    return null;
  }
}

const unreadable = new Error('Unreadable text');
function fail(): never { throw unreadable; }

function parse(text: string): Json {
  let at = 0;

  const space = () => { while (text[at] === ' ' || text[at] === '\t' || text[at] === '\n' || text[at] === '\r') at++; };
  const digits = () => {
    const start = at;
    while (text[at] >= '0' && text[at] <= '9') at++;
    if (at === start) fail();
  };

  function string(): string {
    const start = at++;
    while (text[at] !== '"') {
      if (at >= text.length) fail();
      at += text[at] === '\\' ? 2 : 1;
    }
    at++;
    let value: string;
    try { value = JSON.parse(text.slice(start, at)); } catch { return fail(); }
    return halfPair.test(value) ? fail() : value;
  }

  function number(): string {
    const start = at;
    if (text[at] === '-') at++;
    if (text[at] === '0') at++; else digits();
    if (text[at] === '.') { at++; digits(); }
    if (text[at] === 'e' || text[at] === 'E') {
      at++;
      if (text[at] === '+' || text[at] === '-') at++;
      digits();
    }
    return text.slice(start, at);
  }

  function object(level: number): Json {
    const members = new Map<string, Json>();
    let repeated = false;
    at++;
    space();
    if (text[at] === '}') { at++; return { kind: 'object', members, repeated }; }
    for (;;) {
      space();
      if (text[at] !== '"') fail();
      const name = string();
      space();
      if (text[at++] !== ':') fail();
      if (members.has(name)) repeated = true;
      members.set(name, value(level));
      space();
      const next = text[at++];
      if (next === '}') return { kind: 'object', members, repeated };
      if (next !== ',') fail();
    }
  }

  function list(level: number): Json {
    const items: Json[] = [];
    at++;
    space();
    if (text[at] === ']') { at++; return { kind: 'list', items }; }
    for (;;) {
      items.push(value(level));
      space();
      const next = text[at++];
      if (next === ']') return { kind: 'list', items };
      if (next !== ',') fail();
    }
  }

  function value(level: number): Json {
    space();
    const first = text[at];
    if ((first === '{' || first === '[') && level === deepest) fail();
    if (first === '{') return object(level + 1);
    if (first === '[') return list(level + 1);
    if (first === '"') return { kind: 'text', value: string() };
    for (const word of ['true', 'false', 'null']) if (text.startsWith(word, at)) { at += word.length; return { kind: 'other' }; }
    return { kind: 'number', written: number() };
  }

  const result = value(0);
  space();
  return at === text.length ? result : fail();
}

/** Whether a JSON number has exactly the value one. Exact, and an exponent is never expanded (UI-R100). */
export function isOne(written: string): boolean {
  const [, whole, fraction = '', sign, exponent = '0'] = /^([0-9]+)(?:\.([0-9]+))?(?:[eE]([+-]?)([0-9]+))?$/.exec(written) ?? [];
  if (whole === undefined) return false; // a minus sign
  const digits = whole + fraction;
  const first = digits.search(/[1-9]/);
  if (digits[first] !== '1' || /[1-9]/.test(digits.slice(first + 1))) return false;
  // The digit one stands `place` positions left of the units. The exponent must take it back exactly.
  const place = whole.length - 1 - first;
  const size = exponent.replace(/^0+/, '') || '0';
  return size === String(Math.abs(place)) && (place === 0 || (sign === '-') === place > 0);
}
