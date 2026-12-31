// Illustrations printed on the six covers. Keep the titles and chapter
// counts as text so they follow the published edition of each volume.
import { chapters } from './books.mjs';
import { escape } from './source.mjs';

const colors = {
  'digital-logic': ['#153ce6', '#f2f5ff', '#9fc7ff'],
  cpu8: ['#f0b447', '#181b20', '#81511a'],
  'mos-6502': ['#263649', '#f6f4e9', '#91b1d6'],
  'apple-ii': ['#e8e6de', '#131921', '#1643c3'],
  'game-boy': ['#c8e58b', '#142b22', '#53753d'],
  'risc-v-linux': ['#264964', '#e7f4ff', '#85d7f7']
};
const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');
const line = (d, stroke, width, fill = 'none') =>
  `<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="${fill}"/>`;
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const rect = (x, y, width, height, fill, stroke = 'none', weight = 1) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}" stroke="${stroke}" stroke-width="${weight}" rx=".5"/>`;

function illustration(slug, paper, ink, accent) {
  switch (slug) {
    case 'digital-logic':
      return (
        repeat(6, i =>
          line(`M0 ${147 + i * 12}H${34 + i * 7}l${34 - i * 1.5} ${34 - i * 1.5}H192`, accent, 1.27)
        ) +
        line('M62 136H99A39 39 0 0 1 99 214H62Z', ink, 2.2, paper) +
        line('M0 151H62M0 199H62M138 175H190', ink, 2.1) +
        dot(38, 151, 4.7, ink) +
        dot(38, 199, 4.7, ink) +
        dot(163, 175, 4.7, ink) +
        line('M73 147H99A28 28 0 0 1 99 203H73ZM84 158H99A17 17 0 0 1 99 192H84Z', ink, 1.48)
      );
    case 'cpu8':
      return (
        repeat(13, i => line(`M0 ${131 + i * 7.3}H190M${55 + i * 7.3} 112V239`, ink, 1.25)) +
        rect(44, 120, 111, 111, paper, ink, 2) +
        rect(52, 128, 95, 95, ink) +
        repeat(9, i =>
          rect(62 + 4 * i, 138 + 4 * i, 75 - 8 * i, 75 - 8 * i, 'none', i % 2 ? accent : paper, 1.5)
        ) +
        dot(58, 134, 2, paper)
      );
    case 'mos-6502':
      return (
        '<g transform="rotate(-23 98 170)">' +
        repeat(20, i => rect(26 + i * 7.3, 126, 3.74, 88, accent) + rect(26 + i * 7.3, 126, 2.58, 85, ink)) +
        rect(21, 138, 155, 64, paper, ink, 1.85) +
        rect(26, 143, 145, 54, paper, accent) +
        dot(34, 151, 3, ink) +
        '<text x="98" y="178" font-size="26" letter-spacing="3" text-anchor="middle">6502</text></g>'
      );
    case 'apple-ii': {
      const terminal = [
        '1',
        '11',
        '011',
        '0011',
        '00011',
        '00011',
        '0011',
        '01100001111111',
        '11000001111111',
        '1'
      ];
      return repeat(10, y =>
        repeat(14, x =>
          rect(
            24 + x * 10.78,
            120 + y * 10.78,
            9.55,
            9.55,
            terminal[y][x] === '1' ? (x > 5 ? accent : ink) : '#d7d6cd'
          )
        )
      );
    }
    case 'game-boy':
      return (
        repeat(19, i => {
          const x = 18 + i * 8.62,
            y = 135 + Math.sin(i * 0.36) * 17;
          return rect(x, 118, 5.3, 107, ink) + rect(x, y, 5.3, 35, accent) + rect(x, y + 10, 5.3, 12, paper);
        }) + rect(15, 113, 169, 117, 'none', ink, 1.5)
      );
    case 'risc-v-linux':
      return (
        repeat(10, i => line(`M${8 + i * 14} 224v-26l22-22v-29l22-22v-11`, i % 2 ? ink : accent, 2.42)) +
        repeat(
          10,
          i =>
            dot(30 + i * 14, 176, 4.8, paper) +
            dot(30 + i * 14, 176, 4.1, i % 2 ? accent : ink) +
            dot(52 + i * 14, 115, 2.76, ink)
        )
      );
  }
}

const mark = `<svg viewBox="0 0 41 40" aria-hidden="true">
  <path d="M35 4H13L3 14v12l10 10h22M30 12H16l-5 5v6l5 5h14M19 20h18" fill="none"
    stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export function spine(book, selected) {
  const [bg, fg, accent] = colors[book.slug];
  const number = String(book.number).padStart(2, '0'),
    title = escape(book.name);
  return `<button class="book-cover" data-vol="${book.slug}" aria-pressed="${selected}"
    style="--bind:${bg};--type:${fg}" aria-label="Select ${title}">
    <span class="book-spine"><b>${number}</b><strong>${title}</strong>${mark}</span>
    <span class="book-face">
      <svg viewBox="0 0 190 262" fill="currentColor" font-family="Geist Mono" font-weight="520" aria-hidden="true">
        <g transform="translate(18 16) scale(.39)">${mark.replace('<svg ', '<svg width="41" height="40" ')}</g>
        <text x="174" y="28" text-anchor="end" font-size="11" letter-spacing=".5">VOL. ${number}</text>
        <path d="M18 42H174M18 240H174" stroke="currentColor" stroke-width=".7"/>
        <text x="18" y="77" font-family="Geist" font-size="${book.number === 1 ? 25.3 : 28.25}"
          font-weight="585" letter-spacing="-1.44">${title}</text>
        ${illustration(book.slug, bg, fg, accent)}
        <g font-size="8.56" letter-spacing=".52">
          <text x="18" y="254">CIRCT</text>
          <text x="174" y="254" text-anchor="end">${chapters(book).length} CHAPTERS</text>
        </g>
      </svg>
    </span>
  </button>`;
}
