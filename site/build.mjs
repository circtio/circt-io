import { execFileSync } from 'node:child_process';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { halfAdder, workflow } from './workflow.mjs';
import { highlight } from './highlight.mjs';
import { bookCard, bookPage, booksIndex, chapterPage } from './book-pages.mjs';
import { bookURL, booksDate, booksRevision, chapters, pageURL, readBooks, text } from './books.mjs';
import { escape, icon } from './source.mjs';
import { buildDocs } from './docs.mjs';
import { indexBooks } from './search.mjs';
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
const fromWeb = path => join(web, path);
// Line anchors must keep pointing at the implementation readers are running.
// Use the same Git tree as the Pages build, including during a local rebuild.
const revision = (await read('site/workspace.rev')).trim();
if (!/^[0-9a-f]{40}$/.test(revision)) throw new Error('Invalid workspace revision');
const tree = execFileSync('git', ['-C', resolve(web, '../..'), 'ls-tree', revision + ':packages'], { encoding: 'utf8' });
const pins = new Map([['circt-workspace', revision], ['circt-books', booksRevision]]);
for (const [, hash, repo] of tree.matchAll(/^160000 commit ([0-9a-f]{40})\t([\w-]+)$/gm)) pins.set(repo, hash);
function pinSources(html) {
  // Keep visits to the books and simulator on the current build. Preserve
  // absolute canonical URLs and the embeddable markup intended for other sites.
  html = html.replace(/(<a\b[^>]*?\shref=")https:\/\/circt\.io\//gi, '$1/');
  return html.replace(/(https:\/\/github\.com\/circtio\/([\w-]+)\/(?:blob|tree)\/)main\//g, (_, prefix, repo) => {
    if (!pins.has(repo)) throw new Error('Missing workspace pin for ' + repo);
    return prefix + pins.get(repo) + '/';
  });
}
const wrapper = securePage(await read('site/template.html'));
const page = (page, path, title, description, content, extras = '', card = 'site') => {
  if (page === 'article' || page === 'blog') extras += '<script type="module" src="/assets/books.js"></script>';
  const values = { title: escape(title), description: escape(description), path, page, content: pinSources(content), extras,
    card, type: page === 'article' ? 'article' : 'website' };
  return write(path.endsWith('.html') ? path : path + 'index.html', wrapper.replace(/{{(\w+)}}/g, (_, name) => values[name]));
};

// Build from an explicit allowlist so neither the checkout nor third-party
// sources, tests or build tools can be served by Pages.
const full = !process.argv.includes('--content-only');
const preview = process.argv.includes('--docs-working-tree');
if (preview && !full) throw new Error('Documentation preview needs a full build.');
const books = await readBooks({ preview: process.argv.includes('--books-working-tree') });
const pageCount = books.reduce((n, book) => n + book.pages.length, 0);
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
// the new address, even if the browser has JavaScript disabled.
async function redirect(from, destination, title, link) {
  const [path, anchor] = destination.split('#');
  const target = await read(join(out, path.endsWith('/') ? path + 'index.html' : path + '.html'));
  if (anchor && !target.includes('id="' + anchor + '"')) throw new Error('Missing section ' + destination);
  await write(from.slice(1) + (from.endsWith('/') ? 'index.html' : ''), `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · CIRCT</title>
<link rel="canonical" href="https://circt.io${path}">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=${destination}">
</head><body><main><a href="${destination}">${link}</a></main></body></html>
`);
}
for (const [from, destination] of Object.entries(JSON.parse(await read('site/redirects.json')))) {
  if (!/^\/[a-z0-9/-]+\.html$/.test(from) || !/^\/docs\/[a-z0-9/-]+#[a-z0-9-]+$/.test(destination)) {
    throw new Error('Invalid documentation redirect ' + from + ' → ' + destination);
  }
  await redirect(from, destination, 'Reference moved', 'Open the example in the CIRCT documentation');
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
  .replace('{{books}}', () => books.map(bookCard).join(''))
  .replace('{{chapter-count}}', String(books.reduce((n, book) => n + chapters(book).length, 0)))
  .replace('{{workflow-source}}', () => Object.entries(workflow).map(([id,ruby],i) =>
    `<section data-stage="${id}"${i === 0 ? '' : ' hidden'}><div class="code-header"><a href="/labs/half_adder.rb" download title="Download all four steps" aria-label="Download complete half_adder.rb">half_adder.rb ${icon('down')}</a>
      <button type="button" data-copy-text>${icon('copy')}<span>Copy</span></button></div>
      ${highlight(ruby, id + ' example')}</section>`).join(''))
  .replace('{{adder-source}}', await rubySource('adder'))
  .replace('{{gates-source}}', await rubySource('gates'))
  .replace('{{counter-source}}', await rubySource('counter'));
await page('home', '/', 'CIRCT — Hardware design for developers and agents',
  'Build hardware in Ruby. Test circuits like software, trace a CPU one clock at a time, and boot xv6 on RISC-V in your browser.', content);

await page('blog', '/books/', 'Digital logic design with circt · Books',
  'Six books that begin with a single gate and end with a computer that runs Linux. Free to read, with labs you can run in Ruby.', booksIndex(books), '', 'books');
for (const book of books) {
  const card = 'book-' + book.slug;
  await page('blog', bookURL(book), book.title + ' · CIRCT', book.subtitle, bookPage(book, books), '', card);
  for (const [name, data] of book.files) await write(bookURL(book).slice(1) + name, data);
  for (const item of book.pages) {
    await page('article', pageURL(book, item), text(item.title) + ' · ' + book.title, item.summary, chapterPage(book, item, books),
      '<script type="module" src="/assets/scroll-regions.js"></script>', card);
  }
}
// The books replaced the articles that used to be at these addresses.
const moved = JSON.parse(await read('site/moved.json'));
for (const [from, destination] of Object.entries(moved)) {
  if (!/^\/blog\/([a-z0-9-]+\/)*$/.test(from) || !/^\/books\/([a-z0-9-]+\/)*(#[a-z0-9-]+)?$/.test(destination)) {
    throw new Error('Invalid book redirect ' + from + ' → ' + destination);
  }
  await redirect(from, destination, 'Moved to the books', 'Open the page in the CIRCT books');
}
await indexBooks(out, books);
const date = booksDate().toUTCString();
const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>CIRCT books</title><link>https://circt.io/books/</link>
<atom:link href="https://circt.io/books/feed.xml" rel="self" type="application/rss+xml"/>
<description>Digital logic design with circt, from a single gate to a computer that runs Linux</description><language>en</language>
${books.map(book => `<item><title>${escape(book.title)}</title><link>https://circt.io${bookURL(book)}</link>
<guid>https://circt.io${bookURL(book)}</guid><pubDate>${date}</pubDate>
<description>${escape(book.subtitle)}</description></item>`).join('\n')}
</channel></rss>\n`;
await write('books/feed.xml', feed);
// Readers who subscribed to the former blog find the books there.
await write('blog/feed.xml', feed);
const map = (await read('quartz-output/sitemap.xml')).replace(/<url>(?:(?!<\/url>)[\s\S])*?<loc>https:\/\/circt\.io\/blog\/<\/loc>[\s\S]*?<\/url>/, '');
const routes = ['/books/', ...books.flatMap(book => [bookURL(book), ...book.pages.map(item => pageURL(book, item))]), '/simulator/'];
await write('sitemap.xml', map.replace('</urlset>', routes.map(url => '<url><loc>https://circt.io' + url + '</loc></url>').join('\n') + '</urlset>'));
if (full) await renderCards(web, out, books);
console.log('Built the homepage, ' + books.length + ' books with ' + pageCount + ' pages, docs, widgets and simulator in _site/');
