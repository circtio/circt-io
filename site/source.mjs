import { resolve } from 'node:path';

export const web = resolve(process.env.CIRCT_WEB || '../circt-workspace/packages/circt-web');
export function escape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}
export function icon(id) {
  return `<svg class="ico" aria-hidden="true"><use href="/assets/icons.svg#${id}"/></svg>`;
}
