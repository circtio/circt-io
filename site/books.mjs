import { execFileSync } from 'node:child_process';
import { readdir, readFile, lstat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { committed } from './stage.mjs';

// The books are written, built and corrected in circt-books. This site only
// chooses a revision, a short name and a cover for each of them.
export const booksProject = resolve(process.env.CIRCT_BOOKS || fileURLToPath(new URL('../../circt-books', import.meta.url)));
export const booksRevision = readFileSync(new URL('books.rev', import.meta.url), 'utf8').trim();
if (!/^[0-9a-f]{40}$/.test(booksRevision)) throw new Error('Invalid books revision');
const shelf = {
  'digital-logic': { name: 'Digital logic', art: 'gates' },
  cpu8: { name: 'CPU8', art: 'cpu', runner: 'cpu' },
  'mos-6502': { name: 'MOS 6502', art: 'mos6502', runner: 'mos6502' },
  'apple-ii': { name: 'Apple II', art: 'apple2', runner: 'apple2' },
  'game-boy': { name: 'Game Boy', art: 'gameboy', runner: 'gameboy' },
  'risc-v-linux': { name: 'RISC-V', art: 'riscv', runner: 'riscv' }
};
const webFile = /^(\d\d-[\w-]+)\/(?:web\/((?:images\/)?[\w-]+\.(?:html|json|png))|([\w-]+\.pdf))$/;

async function workingTree(project) {
  const list = [];
  for (const folder of (await readdir(project)).filter(name => /^\d\d-/.test(name))) {
    const names = (await readdir(join(project, folder, 'web'), { recursive: true })).map(name => 'web/' + name);
    for (const name of [...names, ...(await readdir(join(project, folder))).filter(name => name.endsWith('.pdf'))]) {
      const path = join(project, folder, name);
      const stat = await lstat(path);
      if (!stat.isDirectory()) list.push({ file: folder + '/' + name, regular: stat.isFile(), read: () => readFileSync(path) });
    }
  }
  return list;
}

// Returns the books in reading order. Each page has its HTML, and files
// holds the pictures and the PDF by their path below the book.
export async function readBooks({ project = booksProject, revision = booksRevision, preview = false } = {}) {
  if (preview && process.env.CI) throw new Error('Book previews are local only');
  if (!preview) {
    try { execFileSync('git', ['cat-file', '-e', revision + '^{commit}'], { cwd: project, stdio: 'ignore' }); }
    catch { throw new Error('Fetch circt-books revision ' + revision + ' into ' + project + ' before building the site.'); }
  }
  const folders = new Map();
  for (const entry of preview ? await workingTree(project) : committed(project, revision)) {
    if (!/^\d\d-[^/]+\/(web\/.+|[^/]+\.pdf)$/.test(entry.file)) continue;
    const [, folder, web, pdf] = entry.file.match(webFile) ?? [];
    if (!folder || !entry.regular) throw new Error('Invalid book file ' + entry.file);
    if (!folders.has(folder)) folders.set(folder, new Map());
    folders.get(folder).set(web ?? pdf, entry);
  }
  const books = [...folders].map(([folder, files]) => {
    const read = name => {
      if (!files.has(name)) throw new Error('Missing ' + name + ' in ' + folder);
      return files.get(name).read();
    };
    const book = JSON.parse(read('book.json'));
    if (!shelf[book.slug]) throw new Error('Choose a name and a cover for ' + book.slug);
    const pages = book.pages.map(page => ({ ...page, html: read(page.slug + '.html').toString() }));
    if (new Set(pages.map(page => page.slug)).size !== pages.length) throw new Error('Repeated page in ' + folder);
    const assets = [...files.keys()].filter(name => name.startsWith('images/') || name === book.pdf);
    return { ...book, ...shelf[book.slug], pages, files: new Map([book.pdf, ...assets].map(name => [name, read(name)])) };
  }).sort((a, b) => a.number - b.number);
  if (!books.length || books.some((book, i) => book.number !== i + 1)) throw new Error('The series of books is incomplete');
  return books;
}

export const bookURL = book => '/books/' + book.slug + '/';
export const pageURL = (book, page) => bookURL(book) + page.slug + '/';
export const text = html => html.replace(/<[^>]*>/g, '').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');
export const chapters = book => book.pages.filter(page => page.kind === 'chapter');
// Ask the repository when this revision was made, for the feed.
export const booksDate = () => new Date(execFileSync('git', ['show', '-s', '--format=%cI', booksRevision], { cwd: booksProject, encoding: 'utf8' }).trim());
