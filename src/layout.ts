import { componentsOf, type Catalog, type Section } from './catalog.ts';
import { SetupError } from './errors.ts';
import { isOne, readJson, type Json } from './json.ts';

export type Layout = { readonly version: 1; readonly sections: readonly Section[] };

/** Why a layout was refused. `index` is the position of the section at fault, from zero. */
export type Problem =
  | { reason: 'malformed-layout' | 'unsupported-version' | 'no-sections' | 'too-many-sections' | 'required-section-missing' }
  | { reason: 'malformed-section' | 'unknown-component' | 'unknown-binding' | 'repeated-binding'; index: number };

export type LayoutCheck = { layout: Layout; problem: null } | { layout: null; problem: Problem };

const maximumSections = 12;

function hasOnly(value: Extract<Json, { kind: 'object' }>, ...names: string[]) {
  return value.members.size === names.length && names.every(name => value.members.has(name));
}

/**
 * Accept only sections the host has listed, in the order given, and say why anything else was refused.
 * The problem never repeats the refused value, because a layout can come from outside the host.
 */
export function checkLayoutText(
  text: string | Uint8Array,
  catalog: Catalog,
  required: (section: Section) => boolean,
): LayoutCheck {
  const components = componentsOf(catalog);
  if (typeof required !== 'function') throw new SetupError('The required rule must be a function.');
  const refuse = (problem: Problem) => ({ layout: null, problem });

  const value = readJson(text);
  if (value?.kind !== 'object' || value.repeated) return refuse({ reason: 'malformed-layout' });
  const version = value.members.get('version');
  if (!version) return refuse({ reason: 'malformed-layout' });
  // Another version can have other members, so read the version before them.
  if (version.kind !== 'number' || !isOne(version.written)) return refuse({ reason: 'unsupported-version' });
  const proposed = value.members.get('sections');
  if (!hasOnly(value, 'version', 'sections') || proposed?.kind !== 'list') return refuse({ reason: 'malformed-layout' });
  if (proposed.items.length === 0) return refuse({ reason: 'no-sections' });
  if (proposed.items.length > maximumSections) return refuse({ reason: 'too-many-sections' });

  const sections: Section[] = [];
  const seen = new Set<string>();
  for (const [index, section] of proposed.items.entries()) {
    if (section.kind !== 'object' || section.repeated || !hasOnly(section, 'component', 'binding')) return refuse({ reason: 'malformed-section', index });
    const component = section.members.get('component')!, binding = section.members.get('binding')!;
    if (component.kind !== 'text' || binding.kind !== 'text') return refuse({ reason: 'malformed-section', index });
    if (!Object.hasOwn(components, component.value)) return refuse({ reason: 'unknown-component', index });
    if (!Object.hasOwn(components[component.value], binding.value)) return refuse({ reason: 'unknown-binding', index });
    if (seen.has(binding.value)) return refuse({ reason: 'repeated-binding', index });

    seen.add(binding.value);
    sections.push(Object.freeze({ component: component.value, binding: binding.value }));
  }

  return sections.some(section => {
    const answer: unknown = required(section);
    if (typeof answer !== 'boolean') throw new SetupError('The required rule must return true or false.');
    return answer;
  }) ? { layout: Object.freeze({ version: 1, sections: Object.freeze(sections) }), problem: null }
    : refuse({ reason: 'required-section-missing' });
}
