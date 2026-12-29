import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { escape, icon, sourceAt, web } from './source.mjs';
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

export async function labSource({ slug, series }) {
  const fixture = await readFile(resolve(web, 'widgets/books', series, 'program.rb'), 'utf8');
  const checks = await readFile('labs/' + slug + '/check.rb', 'utf8');
  return fixture.trimEnd() + '\n\n' + checks.trimStart();
}

function excerpt(reference) {
  const { start, range, url, file, code } = sourceAt(reference);
  if (!start || !code.trim()) throw new Error('Empty source excerpt ' + reference);
  const name = file.split('/').at(-1);
  const context = file.split('/').at(-2);
  const number = range.slice(1).replaceAll('L', '').replace('-', '–');
  return `<figure class="source-excerpt">
    <figcaption class="code-header"><a href="${url}" title="${escape(file + range)}">${escape(context + '/' + name)} <span>${number}</span> ${icon('diagonal')}</a>
      <button type="button" data-copy-text aria-label="Copy ${escape(name)} lines ${number}">${icon('copy')}<span>Copy</span></button></figcaption>
    <div style="--start:${Number(start)-1}">${highlight(code, name + ' lines ' + number)}</div></figure>`;
}

function liveFigure(article, program, point, probes) {
  const unit = program.unit;
  const when = unit + ' ' + point.tick;
  const query = new URLSearchParams({ demo: article.demo, preset: article.preset, checkpoint: point.id, view: 'inspect' });
  const rows = Object.entries(point.expect).map(([name, n]) => {
    const pin = probes[name];
    const hex = pin ? (pin.bits > 4 && Math.ceil(pin.bits / 4)) : program.readings.find(r => r.pin === name)?.hex;
    const value = hex ? '0x' + (n >>> 0).toString(16).toUpperCase().padStart(hex,'0') : String(n);
    const nameCell = pin ? `<button data-target="machine" data-control="probe" data-value="${name}" title="Select this probe">${name}</button>` : name;
    return `<tr data-check="${name}" data-hex="${hex || 0}"><th scope="row">${nameCell}</th>
      <td><input aria-label="Expected ${name}" type="text" spellcheck="false" autocomplete="off" value="${value}"></td>
      <td><output>—</output></td><td><span>—</span></td></tr>`;
  }).join('');
  return `<figure class="live-lab">
    <figcaption><span>${escape(point.label)} · ${when}</span>
      <button type="button" hidden data-return-to-text>Return to text</button>
      <a href="/embed/v1/index.html?${escape(query)}">Standalone ${icon('diagonal')}</a></figcaption>
    <circt-widget id="machine" demo="${article.demo}" preset="${article.preset}" checkpoint="${point.id}" view="inspect"
      probes="${point.probes.join(',')}" probe="${point.probes[0]}"></circt-widget>
    <details class="checkpoint-checks" data-tick="${point.tick}" data-unit="${unit}">
      <summary>Assertions at ${when} <span role="status">Waiting for model</span></summary>
      <p>Edit an input above or an expected value below. Select a signal name to probe it. These comparisons use the live run at ${when}.</p>
      <div class="table-wrap" role="region" aria-label="Checkpoint expectations"><table>
        <thead><tr><th scope="col">Signal</th><th scope="col">Expected</th><th scope="col">Observed</th><th scope="col">Result</th></tr></thead>
        <tbody>${rows}</tbody></table></div>
      <div class="check-actions"><button data-target="machine" data-control="seek" data-value="${point.tick}">Seek to ${when}</button>
        <button data-reset-checks>Reset expectations</button><button data-target="machine" data-action="restore">Restore chapter</button></div>
    </details>
  </figure>`;
}

function localLab(slug, ruby, path) {
  return `<section class="local-lab" id="lab">
    <div class="cap">Ruby</div><h2>Run the regression locally</h2>
    <p>Install the <a href="/docs/installation/ruby-sdk">Ruby SDK</a> and <a href="/docs/installation/ruby-sdk#board-packages">board libraries</a>.
      Download <a href="/${path}" download="example.rb">example.rb ${icon('down')}</a> and run it in a new directory.</p>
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
        <button type="button" data-copy-text>${icon('copy')}<span>Copy task</span></button></div>
      <pre><code>${escape(agentTask(slug))}</code></pre>
    </details>
  </section>`;
}

export async function publishLab(article, body, write, catalog, probes, diagram) {
  const { slug, demo, preset, series, checkpoint } = article;
  const path = 'labs/' + slug + '/example.rb';
  const ruby = await labSource(article);
  const model = catalog.find(c => c.demo === demo);
  const program = model?.programs.find(p => p.preset === preset && p.id === series);
  const point = program?.checkpoints.find(c => c.id === checkpoint);
  if (!point) throw new Error('Missing live checkpoint for ' + slug);
  if (body.split('{{lab}}').length !== 2 || body.split('{{machine}}').length !== 2 ||
    !body.includes('{{source:') || (article.number === 1 && !body.includes('{{architecture}}'))) {
    throw new Error('Incomplete chapter ' + slug);
  }
  if (!article.mutation?.from || ruby.split(article.mutation.from).length !== 2) throw new Error('Expected one mutation in ' + slug);
  await write(path, ruby);
  let code = 0, supplement = 0, tableCount = 0;
  const output = body
    .replaceAll(/\{\{read:(\w+)(?::([1-8]))?\}\}/g, (_, name, width) => {
      if (name !== 'ticks' && !point.probes.includes(name)) throw new Error(slug + ' has no opening probe for ' + name);
      const hex = width ? ` data-format="hex" data-width="${width}"` : '';
      return `<output data-history data-pin="${name}"${hex}>—</output>`;
    })
    // The waveform can advance many times per second. These numbers are
    // available to screen readers on demand, without interrupting speech.
    .replaceAll('<output ', '<output aria-live="off" ')
    .replaceAll(/<(button|input|output)\b([^>]*\bdata-(?:action|control|pin|until)="[^"]+"[^>]*)>/gi, (match,tag,attrs) =>
      attrs.includes('data-target=') ? match : '<' + tag + ' data-target="machine"' + attrs + '>')
    .replaceAll(/<table\b[^>]*>[\s\S]*?<\/table>/g, table => {
      const caption = table.match(/<caption>(.*?)<\/caption>/s)?.[1] ||
        [...(table.match(/<thead>(.*?)<\/thead>/s)?.[1] ?? '').matchAll(/<th\b[^>]*>(.*?)<\/th>/gs)]
          .map(m => m[1]).join(', ');
      const name = ['Table ' + ++tableCount, caption.replace(/<[^>]*>/g, '').trim()].filter(Boolean).join(' · ');
      // A bare number is ambiguous outside its column. Use the simulator's
      // actual time unit or stimulus label for each interactive table cell.
      table = table.replaceAll(/<button\b[^>]*data-target="machine"[^>]*>/g, button => {
        const control = button.match(/data-control="([^"]+)"/)?.[1];
        const value = button.match(/data-value="([^"]+)"/)?.[1];
        const action = control === 'seek' ? 'Inspect ' + program.unit :
          program.inputs.find(input => input.name === control)?.label;
        if (!action || !value) throw new Error('Unknown table control in ' + slug);
        const description = escape(action + ' ' + value);
        return button.replace('<button ', `<button aria-label="${description}" title="${description}" `);
      });
      return `<div class="table-wrap" role="region" aria-label="${escape(name)}">${table}</div>`;
    })
    .replaceAll(/<pre><code>([^<]+)<\/code><\/pre>/g, (_, source) =>
      highlight(source.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&'), 'Ruby excerpt ' + ++code))
    .replaceAll(/\{\{source:([^}]+)\}\}/g, (_, ref) => excerpt(ref))
    .replaceAll(/\{\{program:([^}]+)\}\}/g, (_, range) => excerpt('circt-web/widgets/books/' + series + '/program.rb#' + range))
    .replaceAll(/\{\{widget:([\w-]+)(?::([\w-]+))?\}\}/g, (_, name, selection) => {
      const widget = catalog.find(c => c.demo === name);
      if (!widget || (selection && !Object.hasOwn(widget.presets, selection))) throw new Error('Unknown auxiliary circuit ' + name);
      const title = widget.presets[selection] ?? widget.title;
      return `<figure class="live-lab auxiliary"><figcaption>${escape(title)} · Separate experiment</figcaption>
        <circt-widget id="experiment-${++supplement}" demo="${name}"${selection ? ' preset="' + selection + '"' : ''} view="inspect"></circt-widget></figure>`;
    })
    .replace('{{architecture}}', () => diagram)
    .replace('{{machine}}', () => liveFigure(article, program, point, probes[demo]))
    .replace('{{lab}}', () => localLab(slug, ruby, path));
  if (/\{\{[a-z]+[:}]/.test(output)) throw new Error('Unprocessed template in ' + slug);
  return output;
}
