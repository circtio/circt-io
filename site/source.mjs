import { readFileSync } from 'node:fs';
import { resolve, relative } from 'node:path';

export const web = resolve(process.env.CIRCT_WEB || '../circt-workspace/packages/circt-web');
export function escape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}
export const pad = n => String(n).padStart(2, '0');
export function icon(id) {
  return `<svg class="ico" aria-hidden="true"><use href="/assets/icons.svg#${id}"/></svg>`;
}

const cache = new Map();
// Validate paths and line ranges before the site's pinSources resolves main
// to the revision of each project in the exact workspace used for this build.
export function sourceAt(reference) {
  const parts = /^(circt[\w-]*)\/([\w./-]+)(?:#L([1-9]\d*)(?:-L([1-9]\d*))?)?$/.exec(reference);
  if (!parts) throw new Error('Invalid source path ' + reference);
  const [, repo, file, start, end = start] = parts;
  const base = repo === 'circt-workspace' ? resolve(web, '../..') : resolve(web, '..', repo);
  const path = resolve(base, file);
  if (relative(base, path).startsWith('..')) throw new Error('Invalid source path ' + reference);
  if (!cache.has(path)) cache.set(path, readFileSync(path, 'utf8').trimEnd().split(/\r?\n/));
  const lines = cache.get(path);
  if (start && (+end < +start || +end > lines.length)) throw new Error('Invalid line range ' + reference);
  const range = start ? '#L' + start + (end !== start ? '-L' + end : '') : '';
  const url = 'https://github.com/circtio/' + repo + '/blob/main/' + file + range;
  const code = start ? lines.slice(+start - 1, +end) : lines;
  // Remove the indentation common to the excerpt without changing relative levels.
  const indent = Math.min(...code.filter(s => s.trim()).map(s => s.match(/^ */)[0].length));
  return { url, repo, file, range, start, code: code.map(s => s.slice(indent)).join('\n') };
}
