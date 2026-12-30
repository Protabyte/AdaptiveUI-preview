import { members, only, refuse, text, whyRefused } from './data.ts';
import { SetupError } from './errors.ts';

export type Section = { readonly component: string; readonly binding: string };
declare const opaque: unique symbol;
/** What a screen may contain. Made only by `readCatalog`. */
export type Catalog = { readonly [opaque]: true };

export type Components = Readonly<Record<string, Readonly<Record<string, { readonly unit?: string }>>>>;
const made = new WeakMap<object, Components>();
const unreadable = 'It could not be read.';

/** Checks the host's catalog and keeps a copy that nothing can change. Throws `SetupError`. */
export function readCatalog(value: unknown): Catalog {
  try {
    const { version, revision, components } = only(members(value), 'version', 'revision', 'components');
    if (version !== 1) refuse('The version must be the number 1.');
    const catalog = Object.freeze({ version, revision: at('revision', () => name(revision)), components: at('components', () => readComponents(components)) });
    made.set(catalog, catalog.components);
    return catalog as unknown as Catalog;
  } catch (caught) {
    throw new SetupError(`The catalog is not valid. ${whyRefused(caught) ?? unreadable}`);
  }
}

function readComponents(value: unknown): Components {
  const units = new Map<string, string | undefined>();
  return entries(value, bindings => entries(bindings, (binding, bindingName) => {
    const { unit } = only(members(binding), 'unit');
    const read = unit === undefined ? {} : { unit: name(unit) };
    if (units.has(bindingName) && units.get(bindingName) !== read.unit) refuse('A binding has two different units.');
    units.set(bindingName, read.unit);
    return Object.freeze(read);
  }));
}

function entries<T>(value: unknown, read: (value: unknown, name: string) => T): Readonly<Record<string, T>> {
  const from = members(value), copy: Record<string, T> = Object.create(null);
  for (const key of Object.keys(from)) copy[name(key)] = at(key, () => read(from[key], key));
  if (Object.keys(copy).length === 0) refuse('At least one component, and one binding for each, is needed.');
  return Object.freeze(copy);
}

/** Says where in the host's own catalog the mistake is. */
function at<T>(place: string, read: () => T): T {
  try {
    return read();
  } catch (caught) {
    return refuse(`${place} > ${whyRefused(caught) ?? unreadable}`);
  }
}

function name(value: unknown): string {
  const read = text(value);
  if (/\p{Surrogate}/u.test(read)) refuse('A name holds half of a surrogate pair.');
  return read;
}

export function componentsOf(catalog: Catalog): Components {
  const components = made.get(catalog);
  if (!components) throw new SetupError('Use a catalog made by readCatalog.');
  return components;
}

/** The unit a listed section declares, or undefined if it declares none. */
export function unitOf(catalog: Catalog, section: Section): string | undefined {
  const components = componentsOf(catalog);
  try {
    const { component, binding } = only(members(section), 'component', 'binding');
    if (typeof component === 'string' && typeof binding === 'string' &&
        Object.hasOwn(components, component) && Object.hasOwn(components[component], binding)) return components[component][binding].unit;
  } catch { /* the same mistake, reported below */ }
  throw new SetupError('The section is not one of the catalog.');
}
