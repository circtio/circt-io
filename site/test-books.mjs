// Check the published books separately from the browser and Ruby runtime.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { bookURL, chapters, pageURL, readBooks } from './books.mjs';

const read = path => readFileSync('_site/' + path, 'utf8');
const books = await readBooks();
const index = read('books/index.html'), sitemap = read('sitemap.xml');
const search = JSON.parse(read('static/contentIndex.json'));
const instructions = 'docs/tools/coding-agents';
const home = read('index.html');
assert.ok(home.includes('href="/' + instructions + '"'), 'Missing direct link to agent instructions');
assert.doesNotMatch(home, /id="agent"|Debug a failing hardware test|data-verification|data-patch|Copy task/);
assert.equal(search[instructions].title, 'Agent instructions');
assert.ok(sitemap.includes('/' + instructions + '</loc>'));
assert.doesNotMatch(read(instructions + '.html'), /#agent\b|adder-lab|Define the agent task/);

assert.equal(books.length, 6);
let pages = 0;
for (const book of books) {
  const path = bookURL(book);
  const contents = read(path + 'index.html');
  assert.ok(home.includes('href="' + path + '"') && index.includes('href="' + path + '"'), path);
  assert.deepEqual(readFileSync('_site' + path + book.pdf).subarray(0, 5).toString(), '%PDF-');
  assert.ok(contents.includes(path + book.pdf), book.pdf);
  assert.ok(existsSync('_site/assets/cards/book-' + book.slug + '.png'), book.slug);
  // Parts and chapters are complete and in order.
  const list = chapters(book);
  assert.deepEqual(list.map(page => page.number), list.map((_, i) => String(i + 1)), book.slug);
  assert.deepEqual([...new Set(list.map(page => page.part))], book.parts.map((_, i) => i + 1), book.slug);
  for (const page of list) assert.ok(index.includes('href="' + pageURL(book, page) + '"'), page.slug);
  for (const page of book.pages) {
    pages++;
    const link = pageURL(book, page);
    const html = read(link + 'index.html');
    for (const source of [contents, sitemap]) assert.ok(source.includes(link), link);
    assert.ok(search[link.slice(1) + 'index']?.content.length > 40, link);
    assert.ok(html.includes('/assets/cards/book-' + book.slug + '.png'), link);
    assert.ok(html.includes('aria-current="page"'), link);
    // The site has handled every piece of the book, and lost none of it.
    assert.doesNotMatch(html, /\{\{\w+|data-lang=|<pre data-/, link);
    const count = (text, pattern) => text.match(pattern)?.length ?? 0;
    assert.equal(count(html, /class="source-excerpt"/g), count(page.html, /class="listing"/g), link + ' listings');
    assert.equal(count(html, /class="drawing"/g), count(page.html, /<svg /g), link + ' drawings');
    assert.equal(count(html, /<pre\b/g), count(page.html, /<pre\b/g), link + ' code');
    assert.doesNotMatch(html, /github\.com\/circtio\/[\w-]+\/(?:blob|tree)\/main\//, link);
    const ids = Array.from(html.matchAll(/\sid="([^"]+)"/g), m => m[1]);
    assert.equal(ids.length, new Set(ids).size, link + ' duplicate id');
  }
}
// The former articles and their labs are gone, apart from the redirects.
assert.ok(!existsSync('_site/posts') && !existsSync('_site/labs/gates'));
for (const [old, target] of Object.entries(JSON.parse(readFileSync('site/moved.json', 'utf8')))) {
  assert.ok(read(old + 'index.html').includes('url=' + target), old);
  assert.ok(!sitemap.includes('circt.io' + old + '<') && !search[old.slice(1) + 'index'], old + ' should not be indexed');
}
console.log('Verified', books.length, 'books with', pages, 'pages, their PDFs, previews, former addresses and search.');
