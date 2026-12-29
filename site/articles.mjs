import { cover } from './plates.mjs';
import { escape, icon, pad } from './source.mjs';
import foundations from './books/foundations.mjs';
import cpu8 from './books/cpu8.mjs';
import mos from './books/mos-6502.mjs';
import apple from './books/apple-ii.mjs';
import handheld from './books/game-boy.mjs';
import riscv from './books/risc-v.mjs';

export { icon };
export const series = [foundations, cpu8, mos, apple, handheld, riscv].map((book, i) => ({
  ...book, number: i + 1, art: book.id === 'foundations' ? 'gates' : book.demo
}));
export const articles = series.flatMap(book => book.chapters.map((chapter, i) => ({
  ...chapter, date: '2026-12-29', demo: book.demo, preset: book.preset, topic: book.name,
  series: book.id, art: book.art, number: i + 1, total: book.chapters.length
})));
const listing = group => articles.filter(a => a.series === group.id);
export const seriesURL = group => '/blog/series/' + group.id + '/';
export const articleURL = a => '/blog/' + a.slug + '/';

export function storyCard(a, summary = true, keywords = '') {
  return `<a class="story" data-index="${escape(keywords)}" href="${articleURL(a)}"><span class="chapter-no">${pad(a.number)}</span>
    <div><h3 class="story-title">${escape(a.title)}</h3><p${summary ? '' : ' hidden'}>${escape(a.description)}</p></div>${icon('arrow')}</a>`;
}

export function seriesCard(group) {
  return `<a class="series-card" href="${seriesURL(group)}">${cover(group.art)}
    <div class="topic">${escape(group.level)} · ${group.chapters.length} chapters</div>
    <h3>${escape(group.name)} ${icon('arrow')}</h3><p>${escape(group.description)}</p></a>`;
}

export function journalIndex(catalog) {
  function entry(article) {
    const program = catalog.find(c => c.demo === article.demo).programs.find(p => p.id === article.series);
    const point = program.checkpoints.find(p => p.id === article.checkpoint);
    const words = [article.demo, article.preset, point.label, ...point.probes, ...Object.keys(point.expect)];
    return storyCard(article, false, [...new Set(words)].join(' '));
  }
  return `<section class="wrap blog-index">
    <header class="popover-hint"><div class="cap">Engineering blog</div>
      <h1>Hardware architecture in Ruby</h1>
      <p>Follow a program through the hardware that executes it. Six books cover digital logic, processor design and complete systems, with live schematics, timing traces and Ruby tests.</p>
    </header>
    <div class="book-filter">
      <nav class="series-links" aria-label="Jump to book">${series.map(g =>
        `<a href="#${g.id}">${escape(g.name)}</a>`).join('')}</nav>
      <label hidden>Find a chapter<input type="search" autocomplete="off" placeholder="CPU, signal or instruction" data-book-search></label>
    </div>
    <p class="filter-status" role="status"></p>
    ${series.map(group => `<section class="journal-group" id="${group.id}">
      <div class="group-intro"><a class="group-head" href="${seriesURL(group)}">${cover(group.art)}
        <div class="topic">Book ${pad(group.number)} · ${escape(group.level)}</div>
        <h2>${escape(group.name)} ${icon('arrow')}</h2></a><p>${escape(group.description)}</p>
        <a class="text-link" href="${seriesURL(group)}">Architecture and contents ${icon('arrow')}</a></div>
      <div class="compact-chapters">${listing(group).map(entry).join('')}</div>
    </section>`).join('')}
    <div class="archive"><h2>Archive</h2>
      <a href="/blog/introducing-rhdl">Introducing RHDL <span>January 2025 ${icon('arrow')}</span></a>
    </div></section>`;
}

export function seriesPage(group, diagram) {
  const chapters = listing(group);
  const next = series[group.number];
  return `<article class="wrap series-page">
    <header class="popover-hint"><div><div class="crumb"><a href="/blog/">Blog</a> / Book ${pad(group.number)} / ${chapters.length} chapters</div>
      <h1>${escape(group.title)}</h1><p>${escape(group.goal)}</p>
      <div class="actions"><a href="${articleURL(chapters[0])}" class="btn solid">Read chapter 1 ${icon('arrow')}</a>
      <a href="#contents" class="text-link">Contents ${icon('down')}</a></div>
    </div>${cover(group.art)}</header>
    <div class="book-context"><section><h2>Program</h2><p>${escape(group.program)}</p></section>
      <section><h2>Prerequisites</h2><p>${escape(group.prerequisites)}</p></section></div>
    ${diagram}
    <div class="series-body"><h2 id="contents">Contents</h2>${chapters.map(a => storyCard(a)).join('')}
    <footer class="next-story"><span class="cap">${next ? 'Next book' : 'Reference'}</span>
    <a href="${next ? seriesURL(next) : '/docs/'}">${next ? escape(next.title) : 'Documentation'} ${icon('arrow')}</a></footer></div>
  </article>`;
}

function bookMenu(group, current) {
  return `<aside class="book-menu">
    <details open><summary>${icon('book')} ${escape(group.name)} <span>${current.number} / ${current.total}</span></summary>
      <nav aria-label="Book chapters"><a class="menu-index" href="${seriesURL(group)}">Architecture and contents</a>
        <ol>${listing(group).map(a => `<li><a href="${articleURL(a)}"${a.slug === current.slug ? ' aria-current="page"' : ''}>
          <span>${pad(a.number)}</span>${escape(a.title)}</a></li>`).join('')}</ol>
      </nav>
    </details>
  </aside>`;
}

export function articlePage(article, body, next) {
  const group = series.find(g => g.id === article.series);
  const prev = articles[articles.indexOf(article) - 1];
  const sections = [];
  const known = new Set(['machine', 'lab', 'main', 'navigation']);
  body = body.replace(/<h2(?: id="([^"]+)")?>(.*?)<\/h2>/g, (_, given, heading) => {
    const title = heading.replaceAll(/<[^>]+>/g, '');
    const base = given || title.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';
    let id = base;
    for (let i = 2; known.has(id); i++) id = base + '-' + i;
    known.add(id);
    sections.push(`<a href="#${id}">${title}</a>`);
    return `<h2 id="${id}">${heading}</h2>`;
  });
  const full = next && next.series !== article.series;
  const nextBook = series[group.number];
  const nextLink = !next ? '/docs/' : full ? seriesURL(nextBook) : articleURL(next);
  const nextLabel = !next ? 'Documentation' : full ? nextBook.title : next.title;
  return `<div class="reader">
    ${bookMenu(group, article)}
    <article class="essay">
      <header class="essay-head popover-hint">
        <div class="crumb"><a href="/blog/">Blog</a><span>/</span><a href="${seriesURL(group)}">${escape(group.name)}</a>
          <span>/</span> Chapter ${article.number} of ${article.total}</div>
        <h1>${escape(article.title)}</h1><p>${escape(article.description)}</p>
        <nav class="essay-meta" aria-label="Chapter resources">
          <a href="#machine">${icon('wave')} Live trace</a><a href="#lab">${icon('ruby')} Ruby tests</a>
          <a href="/simulator/?runner=${article.demo}">Full simulator ${icon('diagonal')}</a>
        </nav>
      </header>
      <div class="essay-toc">
        <details><summary>In this chapter</summary><nav aria-label="In this chapter">${sections.join('')}</nav></details>
      </div>
      <div class="essay-body">${body}</div>
      <footer class="next-story">
        <span class="cap">${!next ? 'Reference' : full ? 'Next book' : 'Next chapter'}</span>
        <a href="${nextLink}">${escape(nextLabel)} ${icon('arrow')}</a>
        <nav aria-label="Chapter navigation">${prev && prev.series === group.id ? `<a href="${articleURL(prev)}">← ${escape(prev.title)}</a>` : ''}
          <a href="${seriesURL(group)}">All ${escape(group.name)} chapters</a></nav>
      </footer>
    </article>
  </div>`;
}
