export const articles = [
  {
    date: '2026-12-29', slug: 'cpu8', topic: '8-bit CPU', demo: 'cpu',
    title: 'The 21 clocks behind 5 + 3',
    description: 'Follow six instructions through an eight-bit CPU, then change one byte and watch 256 become zero.'
  },
  {
    date: '2026-12-29', slug: 'mos-6502', topic: 'MOS 6502', demo: 'mos6502',
    title: 'What comes after $12FF?',
    description: 'Step through an indirect jump on the standalone MOS 6502. Change one byte and see which page supplies the destination.'
  },
  {
    date: '2026-12-29', slug: 'apple-ii', topic: 'Apple II', demo: 'apple2',
    title: 'Why the Apple II skips seven rows',
    description: 'Walk a 6502 through video memory, one store at a time. At the end of the first line, the next byte lands on line nine.'
  },
  {
    date: '2026-12-29', slug: 'risc-v', topic: 'RISC-V', demo: 'riscv',
    title: 'The bit that changes Y to N',
    description: 'Flip bit 13 in a RISC-V branch. Watch the same two registers send a different letter to a serial port, one clock edge at a time.'
  },
  {
    date: '2026-12-29', slug: 'game-boy', topic: 'Game Boy', demo: 'gameboy',
    title: 'From a button press to a pixel',
    description: 'Play Prince of Persia on the handwritten Game Boy and see how eight buttons share four wires.'
  }
];

export function icon(id) {
  return `<svg class="ico" aria-hidden="true"><use href="/assets/icons.svg#${id}"/></svg>`;
}

// Small vector illustrations for the article index. These are decoration,
// separate from the running models mounted inside each article.
function cover(id) {
  const cpu = `
    <g stroke-width="2" stroke="currentColor" fill="none">
      <path d="M-10 54h102l22 22h32M-10 100h156M-10 146h102l22-22h32M254 76h32l22-22h102M254 100h156M254 124h32l22 22h102"/>
      <rect x="146" y="46" width="108" height="108" rx="8"/>
      <path d="M176 46V0M200 46V0M224 46V0M176 154v46M200 154v46M224 154v46"/>
    </g>
    <rect fill="currentColor" x="158" y="58" width="84" height="84" rx="4"/>
    <text font-size="20" x="200" y="107" fill="#184bde">5 + 3</text>`;
  const mos = `
    <g stroke="currentColor" stroke-width="1.6" fill="none">
      <rect x="130" y="23" width="140" height="41" rx="6"/>
      <rect x="130" y="80" width="140" height="41" rx="6" fill="currentColor"/>
      <rect x="130" y="137" width="140" height="41" rx="6" opacity=".47"/>
      <path d="M270 100h36a12 12 0 0 0 12-12V56a12 12 0 0 0-12-12h-23m8-7-8 7 8 7"/>
      <path d="M318 87v59a12 12 0 0 1-12 12h-23m8-7-8 7 8 7" stroke-dasharray="4 4" opacity=".45"/>
      <path d="M-1 100h118m-9-8 9 8-9 8M0 44h130M0 158h130" opacity=".64"/>
    </g>
    <g font-size="22" fill="currentColor">
      <text x="200" y="51">$1200</text><text x="200" y="108" fill="#cdf1ff">$12FF</text>
      <text x="200" y="165" opacity=".6">$1300</text>
    </g>`;
  const apple = `<g stroke="currentColor" stroke-width="1.8"><rect x="80" y="23" width="240" height="154" rx="12" fill="#123b32"/>
    <rect x="92" y="35" width="216" height="130" rx="6" fill="#102d29"/>
    <path d="M35 56h28m-28 89h28m274-89h28m-28 89h28" opacity=".4"/></g>
    <path fill="currentColor" d="M110 122h12v-10h12v-10h12v-10h12v10h12v10h12v10h12v10h-84zM164 132h12v-10h12v-10h12v-10h12V92h12V82h12V72h12v10h12v10h12v10h12v30z"/>
    <path fill="currentColor" d="M110 140h174v3H110zM125 63h6v6h-6zM197 54h4v4h-4zM274 54h9v9h-9zM177 79h5v5h-5z"/>`;
  const risc = `
    <g fill="none" stroke="currentColor" stroke-width="3">
      <path d="M-5 100h154q29 0 46-26l6-10q11-16 26-16h48m58 0h72"/>
      <path opacity=".5" stroke-dasharray="6 7" d="M149 100q29 0 46 26l6 10q11 16 26 16h48m58 0h72"/>
      <circle cx="304" cy="48" r="27"/><circle cx="304" cy="152" r="27"/>
    </g>
    <circle cx="115" cy="100" r="36" fill="currentColor"/>
    <text x="115" y="107" font-size="22" fill="#ffdcad">13</text>
    <g font-size="25" fill="currentColor"><text x="304" y="57">Y</text><text x="304" y="161">N</text></g>`;
  const pad = `<g transform="rotate(-12,200,100)" stroke="currentColor" stroke-width="2">
    <rect x="74" y="36" width="252" height="137" rx="55" fill="#c4b4ee"/>
    <rect x="74" y="27" width="252" height="137" rx="55" fill="#e8e1ff"/>
    <path fill="currentColor" d="M119 59h22v24h24v22h-24v24h-22v-24H95V83h24z"/>
    <circle cx="244" cy="102" r="18" fill="#9b81ee"/><circle cx="280" cy="79" r="18" fill="#9b81ee"/>
    <path stroke-width="6" stroke-linecap="round" d="m181 137 10-6m11 6 10-6"/></g>`;
  return `<div class="art art-${id}"><svg aria-hidden="true" viewBox="0 0 400 200" text-anchor="middle" font-family="Geist Mono, monospace" font-weight="600">${({ cpu, mos6502: mos, apple2: apple, riscv: risc, gameboy: pad })[id]}</svg></div>`;
}

export function storyCard(article, heading) {
  return `<a class="story" href="/blog/${article.slug}/">${cover(article.demo)}
    <div class="topic">${article.topic} ${icon('arrow')}</div>
    <${heading} class="story-title">${article.title}</${heading}><p>${article.description}</p></a>`;
}

export function articlePage(article, body, next) {
  return `<article class="essay">
    <header class="essay-head popover-hint">
      <div class="crumb"><a href="/blog/">Blog</a> <span>/</span> ${article.topic}
        <time datetime="${article.date}">${new Date(article.date).toLocaleDateString('en-US', {
          day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
        })}</time>
      </div>
      <h1>${article.title}</h1>
      <p>${article.description}</p>
    </header>
    <div class="essay-body">${body}</div>
    <footer class="next-story">
      <span class="cap">Next article</span>
      <a href="/blog/${next.slug}/">${next.title} ${icon('arrow')}</a>
    </footer>
  </article>`;
}
