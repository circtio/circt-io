import { cover } from './plates.mjs';
import { escape, icon } from './source.mjs';
import { highlight } from './highlight.mjs';
import { bookURL, chapters, pageURL, text } from './books.mjs';

const kind = page => page.kind === 'chapter' ? 'Chapter ' + page.number : page.kind === 'appendix' ? 'Appendix ' + page.number : '';
const row = (book, page) => `<a class="story" href="${pageURL(book, page)}" data-index="${escape(page.sections.map(s => text(s.title)).join(' '))}">
  <span class="chapter-no">${page.number}</span><div><h3 class="story-title">${page.title}</h3><p>${escape(page.summary)}</p></div>${icon('arrow')}</a>`;
// Chapters are listed under their parts, on the shelf, in a book and beside a chapter.
const inParts = book => book.parts.map((part, i) => ({ ...part, id: 'part-' + (i + 1), pages: chapters(book).filter(page => page.part === i + 1) }));
const others = (book, name) => book.pages.filter(page => page.kind === name);

export function bookCard(book) {
  return `<a class="series-card" href="${bookURL(book)}">${cover(book.art)}
    <div class="topic">Volume ${book.number} · ${chapters(book).length} chapters</div>
    <h3>${escape(book.name)} ${icon('arrow')}</h3><p>${escape(book.subtitle)}</p></a>`;
}

export function booksIndex(books) {
  return `<section class="wrap blog-index">
    <header class="popover-hint"><div class="cap">Books</div>
      <h1>Digital logic design with circt</h1>
      <p>Six books that begin with a single gate and end with a computer that runs Linux. You don’t need to know anything about hardware. Read them in order, because each one uses what the earlier ones have taught.</p>
    </header>
    <div class="book-filter">
      <nav class="series-links" aria-label="Jump to book">${books.map(b => `<a href="#${b.slug}">${escape(b.name)}</a>`).join('')}</nav>
      <label hidden>Find a chapter<input type="search" autocomplete="off" placeholder="carry, cache or keyboard" data-book-search></label>
    </div>
    <p class="filter-status" role="status"></p>
    ${books.map(book => `<section class="journal-group" id="${book.slug}">
      <div class="group-intro"><a class="group-head" href="${bookURL(book)}">${cover(book.art)}
        <div class="topic">Volume ${book.number} · ${chapters(book).length} chapters</div>
        <h2>${escape(book.title)} ${icon('arrow')}</h2></a><p>${escape(book.subtitle)}</p></div>
      <div class="compact-chapters">${inParts(book).map(part => `<details class="book-part">
        <summary><span>Part ${part.number}</span> ${escape(part.title)} <small>${part.pages[0].number}–${part.pages.at(-1).number}</small></summary>
        ${part.pages.map(page => row(book, page)).join('')}</details>`).join('')}</div>
    </section>`).join('')}
    <div class="archive"><h2>Archive</h2>
      <a href="/blog/introducing-rhdl">Introducing RHDL <span>January 2025 ${icon('arrow')}</span></a>
    </div></section>`;
}

export function bookPage(book, books) {
  const next = books[book.number];
  const [first] = book.pages;
  return `<article class="wrap series-page">
    <header class="popover-hint"><div><div class="crumb"><a href="/books/">Books</a><span>/</span>Volume ${book.number}</div>
      <h1>${escape(book.title)}</h1><p>${escape(book.subtitle)}</p>
      <div class="actions"><a href="${pageURL(book, first)}" class="btn solid">Start reading ${icon('arrow')}</a>
      <a href="${bookURL(book) + book.pdf}" class="text-link">PDF ${icon('down')}</a>
      ${book.runner ? `<a href="/simulator/?runner=${book.runner}" class="text-link">Simulator ${icon('diagonal')}</a>` : ''}</div>
    </div>${cover(book.art)}</header>
    <div class="series-body"><h2 id="contents">Contents</h2>
    ${others(book, 'front').map(page => row(book, page)).join('')}
    ${inParts(book).map(part => `<section class="book-part-list" aria-labelledby="${part.id}"><h2 id="${part.id}"><span>Part ${part.number}</span> ${escape(part.title)}</h2>
      <div class="part-text">${part.text}</div>${part.pages.map(page => row(book, page)).join('')}</section>`).join('')}
    <section class="book-part-list" aria-labelledby="appendices"><h2 id="appendices">Appendices</h2>
      ${others(book, 'appendix').map(page => row(book, page)).join('')}</section>
    <section class="edition" aria-labelledby="edition"><h2 id="edition">About this edition</h2>${book.edition}
      <p>The text, the labs and the answers are in <a href="https://github.com/circtio/circt-books/tree/main/${book.source}">circt-books</a>.</p></section>
    <footer class="next-story"><span class="cap">${next ? 'Next volume' : 'Reference'}</span>
    <a href="${next ? bookURL(next) : '/docs/'}">${next ? escape(next.title) : 'Documentation'} ${icon('arrow')}</a></footer></div>
  </article>`;
}

function bookMenu(book, current) {
  const item = page => `<li><a href="${pageURL(book, page)}"${page === current ? ' aria-current="page"' : ''}><span>${page.number}</span><b>${page.title}</b></a></li>`;
  return `<aside class="book-menu" aria-label="${escape(book.name)}">
    <details open><summary>${icon('book')} ${escape(book.name)} <span>${kind(current)}</span></summary>
      <nav aria-label="Book chapters"><a class="menu-index" href="${bookURL(book)}">Contents</a>
        <ol>${others(book, 'front').map(item).join('')}</ol>
        ${inParts(book).map(part => `<p>${escape(part.title)}</p><ol>${part.pages.map(item).join('')}</ol>`).join('')}
        <p>Appendices</p><ol>${others(book, 'appendix').map(item).join('')}</ol>
      </nav>
    </details>
  </aside>`;
}

// The book says what each piece of code is. Color it, number the lines as in
// the file, and make long tables and drawings scroll on a narrow screen.
function dress(html, page) {
  let tables = 0, pieces = 0;
  html = html
    .replaceAll(/<figure class="listing"([^>]*)><figcaption><span>([\s\S]*?)<\/span>([\s\S]*?)<\/figcaption><pre data-lang="(\w+)" data-start="(\d+)"><code>([\s\S]*?)<\/code><\/pre><\/figure>/g,
      (_, id, caption, file, lang, start, code) => {
        const name = text(file) + ' from line ' + start;
        return `<figure class="source-excerpt"${id}><figcaption class="code-header"><span>${caption}</span>${file}
          <button type="button" data-copy-text aria-label="Copy ${escape(name)}">${icon('copy')}<span>Copy</span></button></figcaption>
          <div style="--start:${start - 1}">${highlight(text(code), name + (++pieces ? ', piece ' + pieces : ''), lang)}</div></figure>`;
      })
    .replaceAll(/<pre data-lang="(\w+)"><code>([\s\S]*?)<\/code><\/pre>/g, (_, lang, code) => lang === 'out'
      ? `<pre class="output" role="region" aria-label="Output ${++pieces}"><code>${code}</code></pre>`
      : highlight(text(code), 'Piece ' + ++pieces, lang))
    .replaceAll('<div class="table-wrap"', () => `<div class="table-wrap" role="region" aria-label="Table ${++tables} on this page"`)
    .replaceAll(/<svg ([^>]*?)width="(\d+)" height="\d+"/g, (_, rest, width) => `<svg ${rest}style="--width:${width}px"`)
    .replaceAll(/<svg [^>]*--width[\s\S]*?<\/svg>/g, svg => `<div class="drawing">${svg}</div>`);
  if (/data-lang=/.test(html)) throw new Error('Unknown piece of code in ' + page.slug);
  return html;
}

export function chapterPage(book, page, books) {
  const at = book.pages.indexOf(page);
  const main = book.pages.filter(p => p.kind !== 'appendix');
  // After the last chapter comes the next volume. The appendices follow each other.
  const row = page.kind === 'appendix' ? others(book, 'appendix') : main;
  const next = row[row.indexOf(page) + 1], prev = row[row.indexOf(page) - 1];
  const volume = books[book.number];
  const part = page.kind === 'chapter' && book.pages[at - 1]?.part !== page.part && book.parts[page.part - 1];
  const answers = others(book, 'appendix').find(p => p.slug.startsWith('answers'));
  const mine = page.kind === 'chapter' && answers?.sections.find(s => text(s.title) === kind(page));
  const label = kind(page);
  return `<div class="reader">
    ${bookMenu(book, page)}
    <article class="essay">
      <header class="essay-head popover-hint">
        <div class="crumb"><a href="/books/">Books</a><span>/</span><a href="${bookURL(book)}">Volume ${book.number}</a>${label ? `<span>/</span> ${label}` : ''}</div>
        <h1>${page.title}</h1>
      </header>
      ${page.sections.length > 1 ? `<div class="essay-toc">
        <details><summary>On this page</summary><nav aria-label="On this page">${page.sections.map(s => `<a href="#${s.id}">${s.title}</a>`).join('')}</nav></details>
      </div>` : ''}
      <div class="essay-body">${part ? `<div class="part-intro"><p class="title">Part ${part.number}. ${escape(part.title)}</p>${part.text.replaceAll(/href="(?!#|https?:)/g, 'href="../')}</div>` : ''}
        ${dress(page.html, page)}
        ${mine ? `<p class="answers"><a href="${pageURL(book, answers)}#${mine.id}">Answers to some of these exercises ${icon('arrow')}</a></p>` : ''}
      </div>
      <footer class="next-story">
        <span class="cap">${next ? page.kind === 'appendix' ? 'Next appendix' : 'Next chapter' : volume ? 'Next volume' : 'Reference'}</span>
        <a href="${next ? pageURL(book, next) : volume ? bookURL(volume) : '/docs/'}"><span>${next ? next.title : volume ? escape(volume.title) : 'Documentation'}</span> ${icon('arrow')}</a>
        <nav aria-label="Chapter navigation">${prev ? `<a href="${pageURL(book, prev)}">← ${prev.title}</a>` : ''}
          <a href="${bookURL(book)}">Contents of volume ${book.number}</a></nav>
      </footer>
    </article>
  </div>`;
}
