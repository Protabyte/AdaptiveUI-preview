import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkLayoutText, readCatalog, SetupError } from '../src/index.ts';

const catalog = readCatalog({ version: 1, revision: 'r1', components: { metric: { late: { unit: 'order' }, rate: {} }, table: { orders: {} } } });
const any = () => true;
const check = (text: string | Uint8Array, required: (section: { component: string }) => boolean = any) => checkLayoutText(text, catalog, required);
const reason = (text: string | Uint8Array) => check(text).problem?.reason ?? 'accepted';
const section = '{"component":"metric","binding":"late"}';
const layout = (version = '1', sections = section) => `{"version":${version},"sections":[${sections}]}`;
const bytes = (...parts: (string | number)[]) => Uint8Array.from(parts.flatMap(part => typeof part === 'number' ? [part] : [...new TextEncoder().encode(part)]));

test('an accepted layout is new, exact and cannot be changed (UI-R001, R121)', () => {
  const { layout: accepted, problem } = check(layout('1.0', `${section}, {"binding":"orders","component":"table"}`));
  assert.equal(problem, null);
  assert.deepEqual(accepted, { version: 1, sections: [{ component: 'metric', binding: 'late' }, { component: 'table', binding: 'orders' }] });
  for (const part of [accepted, accepted!.sections, ...accepted!.sections]) assert.ok(Object.isFrozen(part));
});

test('the version is compared exactly, and an exponent is not expanded (UI-R100)', () => {
  for (const one of ['1', '1.0', '1e0', '1E+0', '1e-0', '1.000e000', '10e-1', '100.0E-2', '0.1e1', '0.001e+3', '0.0010e03']) assert.equal(reason(layout(one)), 'accepted', one);
  for (const other of ['0', '-1', '-1.0', '2', '11', '10', '0.1', '1e1', '1e-1', '10e1', '0.1e-1', '1.00000000000000000001', '0.99999999999999999999', '1e999999999', '1e-999999999', '0e0', '"1"', 'true', 'null', '[1]', '{}'])
    assert.equal(reason(layout(other)), 'unsupported-version', other);
  assert.equal(reason(layout(`1${'0'.repeat(200_000)}e-200000`)), 'accepted');
});

test('unreadable text is refused before anything else (UI-R117, R119)', () => {
  const half = String.fromCharCode(0xd800);
  const cases: Record<string, string | Uint8Array> = {
    'empty': '', 'white space only': ' \n', 'not JSON': 'version 1', 'text after the value': `${layout()} x`, 'two values': `${layout()}${layout()}`,
    'byte order mark in text': `\ufeff${layout()}`, 'byte order mark in bytes': bytes(0xef, 0xbb, 0xbf, layout()),
    'no-break space outside': `\u00a0${layout()}`, 'comment': `/**/${layout()}`, 'trailing comma': layout('1', `${section},`), 'single quotes': layout().replaceAll('"', "'"),
    'leading zero': layout('01'), 'plus sign': layout('+1'), 'no digit after the point': layout('1.'), 'no digit before the point': layout('.1'), 'empty exponent': layout('1e'), 'NaN': layout('NaN'),
    'not UTF-8': bytes('{"version":1,"sections":["', 0xff, '"]}'), 'overlong UTF-8': bytes('{"a', 0xc0, 0x80, '":1}'), 'surrogate in UTF-8': bytes('{"a', 0xed, 0xa0, 0x80, '":1}'), 'cut off UTF-8': bytes(layout(), 0xe2, 0x82),
    'raw half pair': `{"version":2,"a":"${half}"}`, 'escaped half pair': '{"version":2,"a":"\\ud800"}', 'raw half then escaped half': `{"version":2,"a":"${half}\\udc00"}`, 'escaped half then raw half': `{"version":2,"a":"\\ud800${String.fromCharCode(0xdc00)}"}`, 'escaped low half': '{"version":2,"a":"\\udc00x"}', 'pair in the wrong order': '{"version":2,"a":"\\udc00\\ud800"}', 'half pair in a name': '{"version":2,"\\ud800":1}',
    'raw control character': '{"version":2,"a":"\n"}', 'unknown escape': '{"version":2,"a":"\\x"}', 'short escape': '{"version":2,"a":"\\u12"}', 'open text': '{"version":2,"a":"b', 'open escape': '{"version":2,"a":"\\', 'open object': '{"version":2', 'half a word': '{"version":2,"a":tru}',
    '65 levels': `{"version":2,"a":${'['.repeat(64)}${']'.repeat(64)}}`, 'far too deep': '['.repeat(1_000_000),
  };
  for (const [name, text] of Object.entries(cases)) assert.deepEqual(check(text), { layout: null, problem: { reason: 'malformed-layout' } }, name);
  assert.equal(reason(layout('2', '\u0000')), 'malformed-layout');
});

test('unusual but readable text is read (UI-R117, R118)', () => {
  assert.equal(reason(` \t\r\n${layout()}\n `), 'accepted');
  assert.equal(reason(bytes(layout())), 'accepted');
  assert.equal(reason(Buffer.from(layout())), 'accepted');
  assert.equal(reason(layout().replace('"version"', '"versio\\u006e"').replace('"late"', '"l\\u0061te"')), 'accepted');
  assert.equal(reason(`{"version":2,"a":${'['.repeat(63)}${']'.repeat(63)}}`), 'unsupported-version');
  for (const text of ['\\ud83d\\ude00', '😀', '\ufeff', '\\ufeff', '\u2028']) assert.equal(reason(`{"version":2,"a":"${text}"}`), 'unsupported-version');
});

test('a repeated name is refused at its own level (UI-R015, R119, R120)', () => {
  assert.equal(reason('{"version":2,"version":2}'), 'malformed-layout');
  assert.equal(reason('{"version":2,"x":1,"\\u0078":1}'), 'malformed-layout');
  assert.equal(reason('{"version":2,"x":{"a":1,"a":2}}'), 'unsupported-version');
  const twice = '{"component":"metric","binding":"late","binding":"late"}';
  assert.deepEqual(check(layout('1', `${section},${twice}`)).problem, { reason: 'malformed-section', index: 1 });
  assert.deepEqual(check(layout('1', `{"component":"nope","binding":"late"},${twice}`)).problem, { reason: 'unknown-component', index: 0 });
});

test('the first problem in order decides, and nothing of the input is repeated (UI-R002 to R013)', () => {
  const at = (sections: string) => check(layout('1', sections)).problem;
  for (const value of ['[]', '"x"', 'null', '1', '{}', '{"sections":[]}', '{"__proto__":{"version":1}}']) assert.equal(reason(value), 'malformed-layout', value);
  for (const value of ['{"version":1}', '{"version":1,"sections":{}}', '{"version":1,"sections":[],"x":1}', '{"version":1,"sections":null}']) assert.equal(reason(value), 'malformed-layout', value);
  assert.equal(reason(layout('1', '')), 'no-sections');
  assert.equal(reason(layout('1', Array(13).fill('null').join())), 'too-many-sections');
  assert.deepEqual(at(Array(12).fill('null').join()), { reason: 'malformed-section', index: 0 });
  for (const faulty of ['null', '[]', '"metric"', '{"component":"metric"}', '{"component":1,"binding":"late"}', '{"component":"metric","binding":null}', '{"component":"nope","binding":"late","x":1}'])
    assert.deepEqual(at(`${section},${faulty}`), { reason: 'malformed-section', index: 1 }, faulty);
  for (const name of ['METRIC', ' metric', 'metric ', '', 'constructor', '__proto__', 'hasOwnProperty']) assert.deepEqual(at(`{"component":"${name}","binding":"nope"}`), { reason: 'unknown-component', index: 0 }, name);
  for (const name of ['orders', 'Late', 'late ', 'constructor', '__proto__', 'unit']) assert.deepEqual(at(`{"component":"metric","binding":"${name}"}`), { reason: 'unknown-binding', index: 0 }, name);
  assert.deepEqual(at(`${section},${section}`), { reason: 'repeated-binding', index: 1 });
});

test('names are not normalized (UI-R014)', () => {
  const accents = readCatalog({ version: 1, revision: 'r', components: { metric: { 'caf\u00e9': {} } } });
  const proposed = (binding: string) => checkLayoutText(`{"version":1,"sections":[{"component":"metric","binding":"${binding}"}]}`, accents, any).problem;
  assert.equal(proposed('caf\u00e9'), null);
  assert.deepEqual(proposed('cafe\u0301'), { reason: 'unknown-binding', index: 0 });
});

test('the required rule is called late, in order, once each, and must answer true or false (UI-R011, R101)', () => {
  const two = layout('1', `${section},{"component":"table","binding":"orders"}`), seen: string[] = [];
  const rule = (answer: (name: string) => unknown) => (value: { component: string }) => { seen.push(value.component); assert.ok(Object.isFrozen(value)); return answer(value.component) as boolean; };
  check(layout('1', `${section},null`), rule(() => true));
  assert.deepEqual(seen, []);
  assert.deepEqual(check(two, rule(() => false)).problem, { reason: 'required-section-missing' });
  assert.deepEqual(seen.splice(0), ['metric', 'table']);
  assert.equal(check(two, rule(() => true)).problem, null);
  assert.deepEqual(seen.splice(0), ['metric']);
  for (const answer of [undefined, null, 1, 'true', Promise.resolve(true)]) assert.throws(() => check(two, rule(() => answer)), SetupError);
  const own = new Error('from the host');
  assert.throws(() => check(two, () => { throw own; }), error => error === own);
});

test('a mistake in the host’s call throws before the text is read (UI-R122)', () => {
  for (const wrong of [undefined, null, {}, { version: 1, revision: 'r1', components: { metric: { late: {} } } }, { ...catalog }, Object.create(catalog)])
    assert.throws(() => checkLayoutText('not JSON', wrong as typeof catalog, any), SetupError);
  assert.throws(() => checkLayoutText(layout(), catalog, undefined as never), SetupError);
  for (const wrong of [{ version: 1, sections: [] }, undefined, null, 1, new Uint16Array(2), new ArrayBuffer(2)]) assert.throws(() => check(wrong as never), SetupError);
});
