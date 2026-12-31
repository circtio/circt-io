import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { bookURL, chapters, pageURL, text } from './books.mjs';

// Quartz resolves directory records named /index to trailing slash URLs.
export async function indexBooks(out, books) {
  const path = join(out, 'static/contentIndex.json');
  const index = JSON.parse(await readFile(path, 'utf8'));
  // A content-only rebuild may reuse the last index, even after a rename.
  for (const key of Object.keys(index)) if (/^books\//.test(key)) delete index[key];
  delete index['blog/index'];
  const home = await readFile(join(out, 'index.html'), 'utf8');
  index.index.content = home.match(/<meta name="description" content="([^"]+)"/)[1];
  index.index.title = 'CIRCT · Hardware design for developers and agents';
  const add = (url, title, content, links, tags) => {
    const slug = url.slice(1) + 'index';
    index[slug] = { slug, filePath: slug + '.html', title, links: links.map(link => link.slice(1)), tags, content };
  };
  add('/books/', 'Books', 'Digital logic design with circt. ' + books.map(book => book.title).join('. '), books.map(bookURL), []);
  for (const book of books) {
    add(bookURL(book), book.name + ' · Contents of volume ' + book.number, [book.title, book.subtitle, ...book.parts.map(part => part.title),
      ...chapters(book).map(page => text(page.title))].join('. '), book.pages.map(page => pageURL(book, page)), ['book', book.slug]);
    for (const page of book.pages) {
      // The headings and the opening are enough to find a chapter. The index
      // is loaded by every reader who searches, so leave out the rest.
      const words = [...page.html.matchAll(/<p>([\s\S]*?)<\/p>/g)].map(match => text(match[1])).join(' ').replace(/\s+/g, ' ');
      const headings = page.sections.map(section => text(section.title)).join('. ');
      const code = [...new Set(text(page.html).match(/\b[a-z]+(?:_[a-z0-9]+)+\b/g) ?? [])].join(' ');
      add(pageURL(book, page), book.name + ' · ' + text(page.title), [headings, words.slice(0, 1200) || page.summary].filter(Boolean).join('. ') + ' ' + code.slice(0, 600), [bookURL(book)], ['book', book.slug]);
    }
  }
  await writeFile(path, JSON.stringify(index));
}
