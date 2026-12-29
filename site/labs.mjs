import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { icon } from './articles.mjs';

const require = createRequire(resolve('quartz/package.json'));
const { createHighlighter } = await import(pathToFileURL(require.resolve('shiki')));
const highlighter = await createHighlighter({ langs: ['ruby'], themes: ['github-dark'] });

export function highlight(ruby, label = 'Ruby source') {
  return highlighter.codeToHtml(ruby.trimEnd(), { lang: 'ruby', theme: 'github-dark',
    transformers: [{ pre(node) {
      node.properties.tabindex = 0;
      node.properties.role = 'region';
      node.properties['aria-label'] = label;
    } }]
  }).replaceAll(/#6a737d/gi, '#a7b1bd');
}

export async function publishLab(slug, body, write) {
  const path = 'labs/' + slug + '/example.rb';
  const ruby = await readFile(path, 'utf8');
  if (body.split('{{lab}}').length !== 2) throw new Error('Expected one Ruby lab in ' + slug);
  await write(path, ruby);
  const lab = `<section class="local-lab" id="lab">
    <div class="cap">Ruby lab</div><h2>Run it locally</h2>
    <p>Use Ruby 3.3 and a <a href="/docs/installation/getting-started">CIRCT workspace</a> with its packages checked out.
      Save <a href="/${path}" download="example.rb">example.rb ${icon('down')}</a> in the workspace root and run this command there.</p>
    <div class="lab-command"><code>RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib example.rb</code>
      <button type="button" data-copy-text aria-label="Copy command">${icon('copy')}<span>Copy</span></button></div>
    <details><summary>Read the full Ruby example <span>${ruby.trimEnd().split('\n').length} lines</span></summary>
      <div class="code-header"><span>example.rb</span><button type="button" data-copy-text>${icon('copy')} <span>Copy Ruby</span></button></div>
      ${highlight(ruby)}
    </details>
  </section>`;
  let excerpt = 0;
  return body.replaceAll(/<pre><code>([^<]+)<\/code><\/pre>/g, (_, source) =>
    highlight(source.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&'), 'Ruby excerpt ' + ++excerpt))
    .replace('{{lab}}', () => lab);
}
