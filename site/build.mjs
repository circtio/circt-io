import { architecture } from './architecture.mjs';
import { execFileSync } from 'node:child_process';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { halfAdder, workflow } from './workflow.mjs';
import { highlight, publishLab } from './labs.mjs';
import { articles, articlePage, icon, journalIndex, series, seriesCard, seriesPage, seriesURL } from './articles.mjs';
import { buildDocs } from './docs.mjs';
import { indexArticles } from './search.mjs';
import { renderCards } from './cards.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const web = resolve(process.env.CIRCT_WEB || '../circt-workspace/packages/circt-web');
const out = resolve('_site');
const read = path => readFile(path, 'utf8');
// Some Pages redirects arrive over HTTP. The Ruby runtime requires a
// secure context. Keep local servers and third-party embed origins intact.
const securePage = html => html.replace('<head>', `<head><script>
  if (location.protocol === 'http:' && (location.host === 'circt.io' || location.host === 'www.circt.io')) {
    location.replace('https://circt.io' + location.pathname + location.search + location.hash);
  }
</script>`);
const write = async (path, content) => {
  const file = join(out, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, content);
};
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fromWeb = path => join(web, path);
// Line anchors must keep pointing at the implementation readers are running.
// Use the same Git tree as the Pages build, including during a local rebuild.
const revision = (await read('site/workspace.rev')).trim();
if (!/^[0-9a-f]{40}$/.test(revision)) throw new Error('Invalid workspace revision');
const tree = execFileSync('git', ['-C', resolve(web, '../..'), 'ls-tree', revision + ':packages'], { encoding: 'utf8' });
const pins = new Map([['circt-workspace', revision]]);
for (const [, hash, repo] of tree.matchAll(/^160000 commit ([0-9a-f]{40})\t([\w-]+)$/gm)) pins.set(repo, hash);
function pinSources(html) {
  // Keep visits to the blog and simulator on the current build. Preserve
  // absolute canonical URLs and the embeddable markup intended for other sites.
  html = html.replace(/(<a\b[^>]*?\shref=")https:\/\/circt\.io\//gi, '$1/');
  return html.replace(/(https:\/\/github\.com\/circtio\/([\w-]+)\/(?:blob|tree)\/)main\//g, (_, prefix, repo) => {
    if (!pins.has(repo)) throw new Error('Missing workspace pin for ' + repo);
    return prefix + pins.get(repo) + '/';
  });
}
const wrapper = securePage(await read('site/template.html'));
const catalog = JSON.parse(await read(fromWeb('dist/embed/v1/catalog.json')));
const probes = JSON.parse(await read(fromWeb('widgets/models/probes.json')));
const maps = new Map(series.map(book => [book.id, architecture(book)]));
if (!catalog.length) throw new Error('The v1 embed catalog is empty');
const page = (page, path, title, description, content, extras = '') => {
  if (page === 'article' || page === 'blog') extras += '<script type="module" src="/assets/books.js"></script>';
  const values = { title: escape(title), description: escape(description), path, page, content: pinSources(content), extras,
    card: page === 'article' ? path.split('/')[2] : path.startsWith('/blog/series/')
      ? 'series-' + path.split('/')[3] : page === 'blog' ? 'blog' : 'site',
    type: page === 'article' ? 'article' : 'website' };
  return write(path.endsWith('.html') ? path : path + 'index.html', wrapper.replace(/{{(\w+)}}/g, (_, name) => values[name]));
};

// Build from an explicit allowlist so neither the checkout nor third-party
// sources, tests or build tools can be served by Pages.
const only = process.argv.find(arg => arg.startsWith('--series='))?.split('=')[1];
if (only && !series.some(s => s.id === only)) throw new Error('Unknown series ' + only);
const full = !only && !process.argv.includes('--content-only');
const preview = process.argv.includes('--docs-working-tree');
if (preview && !full) throw new Error('Documentation preview needs a full build.');
if (full) {
  await buildDocs(web, pins.get('circt-docs'), preview);
  for (const entry of ['quartz-output/docs/index.html', 'dist/index.html', 'dist/embed/v1/embed.js']) {
    await read(entry.startsWith('dist/') ? fromWeb(entry) : entry);
  }
  await rm(out, { recursive: true, force: true });
  await cp('quartz-output', out, { recursive: true });
  for (const file of await readdir(out, { recursive: true })) {
    if (!file.endsWith('.html')) continue;
    const input = await read(join(out,file));
    const pinned = securePage(pinSources(input));
    if (pinned !== input) await write(file, pinned);
  }
  await cp(fromWeb('dist'), join(out, 'simulator'), {
    recursive: true, filter: source => source !== fromWeb('dist/embed')
  });
  await write('simulator/index.html', securePage(await read(fromWeb('dist/index.html'))));
  await write('.nojekyll', '');
}
await cp(fromWeb('dist/embed/v1'), join(out, 'embed/v1'), { recursive: true });
await cp('assets', join(out, 'assets'), { recursive: true });
await cp('brand', join(out, 'brand'), { recursive: true });
// Pages cannot serve server-side redirects. Point bookmarks directly at
// the migrated example, even if the browser has JavaScript disabled.
const redirects = JSON.parse(await read('site/redirects.json'));
for (const [oldPath, destination] of Object.entries(redirects)) {
  if (!/^\/[a-z0-9/-]+\.html$/.test(oldPath) || !/^\/docs\/[a-z0-9/-]+#[a-z0-9-]+$/.test(destination)) {
    throw new Error('Invalid documentation redirect ' + oldPath + ' → ' + destination);
  }
  const [path, anchor] = destination.split('#');
  const target = await read(join(out, path.endsWith('/') ? path + 'index.html' : path + '.html'));
  if (!target.includes('id="' + anchor + '"')) throw new Error('Missing documentation section ' + destination);
  await write(oldPath.slice(1), `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Reference moved · CIRCT</title>
<link rel="canonical" href="https://circt.io${path}">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=${destination}">
</head><body><main><a href="${destination}">Open the example in the CIRCT documentation</a></main></body></html>
`);
}

async function rubySource(name) {
  const ruby = await read(fromWeb('widgets/rtl/' + name + '.rb'));
  const block = ruby.match(/^  (?:behavior|sequential)[\s\S]*?^  end$/m);
  if (!block) throw new Error('Missing ' + name + ' model body');
  return escape(block[0].replace(/^  /gm, ''))
    .replace(/\b(behavior|sequential|do|end)\b/g, '<b>$1</b>')
    .replace(/^  (\w+)_out( .+)$/gm, (_, gate, rhs) =>
      `<button data-target="truth" data-control="gate" data-value="${gate}" aria-pressed="false">  <span>${gate}_out</span>${rhs}</button>`);
}
await write('labs/half_adder.rb', halfAdder);
for (const file of ['half_adder.rb', 'check.rb']) {
  await write('labs/agent/' + file, await read('labs/agent/' + file));
}
const content = (await read('index.html'))
  .replace(/{{icon:(\w+)}}/g, (_, name) => icon(name))
  .replace('{{stories}}', series.map(seriesCard).join(''))
  .replace('{{chapter-count}}', String(articles.length))
  .replace('{{workflow-source}}', () => Object.entries(workflow).map(([id,ruby],i) =>
    `<section data-stage="${id}"${i === 0 ? '' : ' hidden'}><div class="code-header"><a href="/labs/half_adder.rb" download title="Download all four steps" aria-label="Download complete half_adder.rb">half_adder.rb ${icon('down')}</a>
      <button type="button" data-copy-text>${icon('copy')}<span>Copy</span></button></div>
      ${highlight(ruby, id + ' example')}</section>`).join(''))
  .replace('{{adder-source}}', await rubySource('adder'))
  .replace('{{gates-source}}', await rubySource('gates'))
  .replace('{{counter-source}}', await rubySource('counter'));
await page('home', '/', 'CIRCT — Hardware design for developers and agents',
  'Build hardware in Ruby. Test circuits like software, trace a CPU one clock at a time, and boot xv6 on RISC-V in your browser.', content);

await page('blog', '/blog/', 'Hardware architecture in Ruby · CIRCT engineering blog',
  'Implementation guides with executable Ruby examples, live hardware simulations and regression tests for logic circuits, CPUs and complete systems.', journalIndex(catalog));
for (const group of series) {
  await page('blog', seriesURL(group), group.title + ' · CIRCT', group.description, seriesPage(group, maps.get(group.id)));
}

for (const [i, article] of articles.entries()) {
  if (only && article.series !== only) continue;
  const { slug, title, description } = article;
  const body = await publishLab(article, await read('posts/' + slug + '.html'), write, catalog, probes, maps.get(article.series));
  if (!catalog.some(c => c.demo === article.demo) || !body.includes(`demo="${article.demo}"`)) throw new Error('Missing live model for ' + slug);
  const extras = '<script type="module" src="/assets/scroll-regions.js"></script>';
  await page('article', '/blog/' + slug + '/', title + ' · CIRCT', description,
    articlePage(article, body, articles[i + 1]), extras);
}
if (only) {
  console.log('Rebuilt ' + only + ' chapters for local development');
  process.exit(0);
}
await indexArticles(out, articles, series);
const links = articles.map(a => ({ ...a, url: 'https://circt.io/blog/' + a.slug + '/' }));
await write('blog/feed.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>CIRCT</title><link>https://circt.io/blog/</link>
<atom:link href="https://circt.io/blog/feed.xml" rel="self" type="application/rss+xml"/>
<description>Hardware design, simulation and verification with CIRCT</description><language>en</language>
${links.map(a => `<item><title>${escape(a.title)}</title><link>${a.url}</link>
<guid>${a.url}</guid><category>${escape(a.topic)}</category><pubDate>${new Date(a.date).toUTCString()}</pubDate>
<description>${escape(a.description)}</description></item>`).join('\n')}
</channel></rss>\n`);
const map = await read('quartz-output/sitemap.xml');
const routes = [...links.map(a => a.url), ...series.map(g => 'https://circt.io' + seriesURL(g)), 'https://circt.io/simulator/'];
await write('sitemap.xml', map.replace('</urlset>', routes.map(url => '<url><loc>' + url + '</loc></url>').join('\n') + '</urlset>'));
if (full) await renderCards(web, out, articles, series);
console.log('Built the homepage, blog, ' + articles.length + ' book chapters, docs, widgets and simulator in _site/');
