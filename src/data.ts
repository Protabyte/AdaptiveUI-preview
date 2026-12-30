// Reads the host's own objects without running their code (UI-R124). Every function throws on anything else;
// the caller decides whether that is a SetupError or a refused figure.

const faults = new WeakMap<object, string>();

export function refuse(why: string): never {
  const fault = new TypeError(why);
  faults.set(fault, why);
  throw fault;
}

/** What `refuse` said, or undefined for anything else. Reading the host's object can throw any value, and looking at that value can throw again, so it is only looked up. */
export const whyRefused = (caught: unknown): string | undefined => faults.get(caught as object);

export type Members = Record<string, unknown>;

export function object(value: unknown): object {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return refuse('An object is needed here.');
  const prototype = Object.getPrototypeOf(value);
  return prototype === null || Object.getPrototypeOf(prototype) === null ? value : refuse('An object of a class is not ordinary data.');
}

/** The value of one own member, or undefined if there is none. */
export function member(value: object, name: string | symbol): unknown {
  const found = Object.getOwnPropertyDescriptor(value, name);
  if (!found) return undefined;
  return typeof name === 'string' && found.enumerable && found.value !== undefined ? found.value : refuse('A member is hidden, an accessor, undefined or a symbol.');
}

/** A copy of all own members. The copy has no prototype, so a member can have any name. */
export function members(value: unknown, except?: string): Members {
  const from = object(value), copy: Members = Object.create(null);
  for (const name of Reflect.ownKeys(from)) if (name !== except) copy[name as string] = member(from, name);
  return copy;
}

export function list(value: unknown): unknown[] {
  if (!Array.isArray(value)) return refuse('A list is needed here.');
  const count = Reflect.ownKeys(value).length - 1; // all but `length`
  if (value.length !== count) refuse('A list has a gap or a member of its own.');
  return Array.from({ length: count }, (_, index) => {
    const item = member(value, String(index));
    return item === undefined ? refuse('A list has a gap or a member of its own.') : item;
  });
}

/** The same members, if there are no others. One that is missing fails where its value is read. */
export function only(from: Members, ...names: string[]): Members {
  return Object.keys(from).every(name => names.includes(name)) ? from : refuse('A member is not allowed here.');
}

/** Text with at least one character that is not white space. */
export function text(value: unknown): string {
  return typeof value === 'string' && /\P{White_Space}/u.test(value) ? value : refuse('Text that is not blank is needed here.');
}
