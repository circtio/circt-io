import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(resolve('quartz/package.json'));
const { createHighlighter } = await import(pathToFileURL(require.resolve('shiki')));
const highlighter = await createHighlighter({ langs: ['ruby', 'c', 'asm', 'riscv', 'sh'], themes: ['github-dark'] });

export function highlight(source, label = 'Ruby source', lang = 'ruby') {
  return highlighter.codeToHtml(source.trimEnd(), { lang, theme: 'github-dark',
    transformers: [{ pre(node) {
      node.properties.tabindex = 0;
      node.properties.role = 'region';
      node.properties['aria-label'] = label;
    } }]
  }).replaceAll(/#6a737d/gi, '#a7b1bd');
}
