import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { icon } from './articles.mjs';
import { agentTask } from './agent-tasks.mjs';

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
  const prompt = agentTask(slug).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const boards = ['gates', 'full-adder', 'counter'].includes(slug) ? '' :
    ' and <a href="/docs/installation/ruby-sdk#board-packages">board libraries</a>';
  const lab = `<section class="local-lab" id="lab">
    <div class="cap">Ruby</div><h2>Run the regression locally</h2>
    <p>Install the <a href="/docs/installation/ruby-sdk">Ruby SDK</a>${boards}.
      Save <a href="/${path}" download="example.rb">example.rb ${icon('down')}</a> in a new directory and run it there.</p>
    <div class="lab-command"><code>ruby example.rb</code>
      <button type="button" data-copy-text aria-label="Copy command">${icon('copy')}<span>Copy</span></button></div>
    <p class="lab-checkout">From a <a href="/docs/installation/getting-started#get-the-workspace">workspace checkout</a>, run
      <code>RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib /path/to/example.rb</code>.</p>
    <details class="lab-source"><summary>Ruby source and tests <span>${ruby.trimEnd().split('\n').length} lines</span></summary>
      <div class="code-header"><span>example.rb</span><button type="button" data-copy-text>${icon('copy')} <span>Copy Ruby</span></button></div>
      ${highlight(ruby)}
    </details>
    <details class="agent-task">
      <summary>Reproduce a failure with a coding agent</summary>
      <div class="code-header"><a href="/docs/tools/coding-agents">Agent setup ${icon('arrow')}</a>
        <button type="button" data-copy-text>${icon('copy')}<span>Copy task</span></button>
      </div>
      <pre><code>${prompt}</code></pre>
    </details>
  </section>`;
  let excerpt = 0;
  return body.replaceAll(/<pre><code>([^<]+)<\/code><\/pre>/g, (_, source) =>
    highlight(source.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&'), 'Ruby excerpt ' + ++excerpt))
    .replace('{{lab}}', () => lab);
}
