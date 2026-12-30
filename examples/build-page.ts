// Puts the library, the samples and page.html into one file that opens from disk. `--check` only compares.
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';

const root = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const library = ['errors', 'json', 'data', 'catalog', 'figure', 'layout', 'index'].map(name => ['library', `dist/${name}.js`]);
const samples = ['data', 'desk', 'web', 'page'].map(name => ['samples', `examples/out/${name}.js`]);
const variable = (group: string, from: string) => from === '@protabyte/adaptive-ui' ? 'library_index' : `${group}_${basename(from, '.js')}`;

/** One module as a function, so that two modules can use the same name. */
function wrap([group, path]: string[]): string {
  const names: string[] = [];
  const code = read(path)
    .replace(/^import ['"].+['"];$/gm, '')
    .replace(/^import \{(.+)\} from ['"](.+)['"];$/gm, (_, list, from) => `const {${list}} = ${variable(group, from)};`)
    .replace(/^export \{(.+)\} from ['"](.+)['"];$/gm, (_, list, from) => { names.push(list); return `const {${list}} = ${variable(group, from)};`; })
    .replace(/^export (?=(?:const|function|class) (\w+))/gm, (_, name) => { names.push(name); return ''; });
  if (/^(import|export)\b|<\/script/m.test(code)) throw new Error(`${path} uses something this script does not handle.`);
  return `const ${variable(group, path)} = (() => {\n${code}return {${names.join(', ')}};\n})();`;
}

const page = read('examples/page.html').replace('/*SCRIPT*/', () => `'use strict';\n${[...library, ...samples].map(wrap).join('\n')}\n`);
const target = 'examples/order-desk.html';
if (!process.argv.includes('--check')) writeFileSync(new URL(target, root), page);
else if (read(target) !== page) throw new Error(`${target} is out of date. Run: npm run demo`);
