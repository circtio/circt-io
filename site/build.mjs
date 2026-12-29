import { execFileSync } from 'node:child_process';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { articles, articlePage, icon, storyCard } from './articles.mjs';
import { referencePages } from './reference.mjs';
import { indexArticles } from './search.mjs';
import { renderCards } from './cards.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const web = resolve(process.env.CIRCT_WEB || '../circt-workspace/packages/circt-web');
const out = resolve('_site');
const read = path => readFile(path, 'utf8');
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
  return html.replace(/(https:\/\/github\.com\/circtio\/([\w-]+)\/(?:blob|tree)\/)main\//g, (_, prefix, repo) => {
    if (!pins.has(repo)) throw new Error('Missing workspace pin for ' + repo);
    return prefix + pins.get(repo) + '/';
  });
}
const wrapper = await read('site/template.html');
const stories = heading => articles.map(article => storyCard(article, heading)).join('\n');
const demos = { adder: 'Full adder', gates: 'Logic gates', counter: '4-bit counter',
  ...Object.fromEntries(articles.map(a => [a.demo, a.topic])) };
const page = (page, path, title, description, content, extras = '') => {
  const values = { title: escape(title), description: escape(description), path, page, content: pinSources(content), extras,
    card: page === 'article' ? path.split('/')[2] : page === 'blog' ? 'blog' : 'site',
    type: page === 'article' ? 'article' : 'website' };
  return write(path.endsWith('.html') ? path : path + 'index.html', wrapper.replace(/{{(\w+)}}/g, (_, name) => values[name]));
};

// Build from an explicit allowlist so neither the checkout nor third-party
// sources, tests or build tools can be served by Pages.
const full = !process.argv.includes('--content-only');
if (full) {
  for (const entry of ['quartz-output/docs/index.html', 'dist/index.html', 'dist/embed/v1/embed.js']) {
    await read(entry.startsWith('dist/') ? fromWeb(entry) : entry);
  }
  await rm(out, { recursive: true, force: true });
  await cp('quartz-output', out, { recursive: true });
  await cp(fromWeb('dist'), join(out, 'simulator'), {
    recursive: true, filter: source => source !== fromWeb('dist/embed')
  });
  await cp(fromWeb('dist/embed/v1'), join(out, 'embed/v1'), { recursive: true });
  await write('.nojekyll', '');
}
await cp('assets', join(out, 'assets'), { recursive: true });
await write('css/reference.css', await read('css/reference.css'));
const references = await referencePages();
for (const { path, title, description, content, extras } of references) {
  await page('reference', path, title, description, content, extras);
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
const content = (await read('index.html'))
  .replace(/{{icon:(\w+)}}/g, (_, name) => icon(name))
  .replace('{{stories}}', stories('h3'))
  .replace('{{options}}', Object.entries(demos).map(([id,name]) => `<option value="${id}">${name}</option>`).join(''))
  .replace('{{gates-source}}', await rubySource('gates'))
  .replace('{{counter-source}}', await rubySource('counter'));
await page('home', '/', 'CIRCT — Build hardware. See it run.',
  'Design and simulate digital circuits in code. Try live logic gates, step an 8-bit CPU and run a Game Boy in your browser.', content);

const intro = 'Change an input, step the clock and watch a real hardware model respond. Each article takes apart one of the systems we built with CIRCT.';
await page('blog', '/blog/', 'Interactive hardware articles · CIRCT', intro,
  `<section class="wrap blog-index">
    <header class="popover-hint"><div class="cap">CIRCT blog</div><h1>Inside the hardware</h1><p>${intro}</p></header>
    <div class="story-grid">${stories('h2')}</div>
    <div class="archive"><h2>Archive</h2>
      <a href="/blog/introducing-rhdl">Introducing RHDL <span>January 2025 ${icon('arrow')}</span></a>
    </div></section>`);

for (const [i, article] of articles.entries()) {
  const { slug, title, description } = article;
  const body = await read('posts/' + slug + '.html');
  if (!body.includes(`demo="${article.demo}"`)) throw new Error('Missing live model for ' + slug);
  const extras = `<link rel="stylesheet" href="/assets/essays/${slug}.css">
    <script type="module" src="/assets/scroll-regions.js"></script>
    <script type="module" src="/assets/essays/${slug}.js"></script>`;
  await page('article', '/blog/' + slug + '/', title + ' · CIRCT', description,
    articlePage(article, body, articles[(i + 1) % articles.length]), extras);
}

await indexArticles(out, articles);
const links = articles.map(a => ({ ...a, url: 'https://circt.io/blog/' + a.slug + '/' }));
await write('blog/feed.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>CIRCT</title><link>https://circt.io/blog/</link>
<atom:link href="https://circt.io/blog/feed.xml" rel="self" type="application/rss+xml"/>
<description>Interactive hardware articles</description><language>en</language>
${links.map(a => `<item><title>${escape(a.title)}</title><link>${a.url}</link>
<guid>${a.url}</guid><category>${escape(a.topic)}</category><pubDate>${new Date(a.date).toUTCString()}</pubDate>
<description>${escape(a.description)}</description></item>`).join('\n')}
</channel></rss>\n`);
const map = await read('quartz-output/sitemap.xml');
const routes = [...links.map(a => a.url), ...references.map(r => 'https://circt.io' + r.path), 'https://circt.io/simulator/'];
await write('sitemap.xml', map.replace('</urlset>', routes.map(url => '<url><loc>' + url + '</loc></url>').join('\n') + '</urlset>'));
if (full) await renderCards(web, out, articles);
console.log('Built the homepage, blog, ' + articles.length + ' interactive posts, docs, widgets and simulator in _site/');
