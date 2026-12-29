import { cover } from './plates.mjs';

// This order is the suggested reading path. A project can also be read on its own.
export const series = [
  { id: 'foundations', name: 'Circuit foundations', demo: 'gates', level: 'Logic',
    description: 'Start with two wires. Combine gates into an adder, give it a clock and test every transition.' },
  { id: 'cpu8', name: 'CPU8', demo: 'cpu', level: 'Processor',
    description: 'Build an accumulator, run a six-instruction program and draw a character through memory.' },
  { id: 'mos-6502', name: 'MOS 6502', demo: 'mos6502', level: 'Processor',
    description: 'Trace a single jump from the decoder to the bus and reproduce a quirk of the original silicon.' },
  { id: 'apple-ii', name: 'Apple II', demo: 'apple2', level: 'Computer',
    description: 'Follow a store onto the board, map text memory and wire the keyboard to the screen.' },
  { id: 'game-boy', name: 'Game Boy', demo: 'gameboy', level: 'Handheld',
    description: 'Follow the SM83, wake a stopped CPU, draw a frame and replay a button press from a checkpoint.' },
  { id: 'risc-v', name: 'RISC-V', demo: 'riscv', level: 'System',
    description: 'Build up from the register file to a pipelined core, virtual memory and an xv6 shell.' }
];

const chapters = {
  foundations: [
    ['gates', 'One bit, six gates', 'Write a truth table as a test. Then build the gates that make a one-bit equality check work.', 'gates'],
    ['full-adder', 'Where the carry goes', 'Wire two half adders together and use eight input combinations to catch a missing carry.', 'adder'],
    ['counter', 'Teach a circuit to count', 'Give a four-bit word a clock. Trace its first rollover and see what reset does between edges.', 'counter']
  ],
  cpu8: [
    ['cpu8-alu', 'When 127 + 1 becomes −128', 'Build an eight-bit adder and probe the CPU8 arithmetic unit to separate carry from signed overflow.'],
    ['cpu8', 'The 21 clocks behind 5 + 3', 'Wire the accumulator to memory, then catch a write that leaves its destination unchanged.'],
    ['cpu8-display', 'Put an X at row 10', 'Assemble a 16-bit pointer from two scratch bytes and step through the store that lights a display cell.']
  ],
  'mos-6502': [
    ['mos-6502-decoder', 'Two opcodes, one jump', 'Build a decoder for $4C and $6C and watch its choice change the bus traffic.'],
    ['mos-6502-fetch', 'Why read $8001 twice?', 'Clock two operand registers and find the one edge that captures each byte.'],
    ['mos-6502', 'A jump across the page boundary', 'Reproduce the 6502’s indirect jump quirk and distinguish a lucky answer from a correct bus trace.']
  ],
  'apple-ii': [
    ['apple-ii-bus', 'One instruction on the Apple II bus', 'Decode an indexed store and follow the board’s own 6502 from register X to a RAM write.'],
    ['apple-ii', 'The 64 bytes you can’t see', 'Map the Apple II text page and find the program that rewrites its own store instruction.'],
    ['apple-ii-keyboard', 'Eleven bits from key to screen', 'Send a PS/2 frame through the keyboard controller, then use the 6502 to capture a disappearing strobe.']
  ],
  'game-boy': [
    ['game-boy-cpu', 'Fetch a byte on the SM83', 'Step through the four clock phases of a Game Boy read and catch the exact moment the CPU samples a changing register.'],
    ['game-boy-joypad', 'Wake a sleeping CPU', 'Wire the active-low joypad matrix, stop the CPU clock and use one switch to resume a tiny boot program.'],
    ['game-boy-lcd', 'Paint a frame in 70,224 dots', 'Follow a byte from video RAM through two bitplanes and a palette, then verify every pixel across two frames.'],
    ['game-boy', 'Replay a button press', 'Fork a running Game Boy from a saved state and trace a single input until two screens disagree.']
  ],
  'risc-v': [
    ['risc-v-registers', 'Give x0 a write port', 'Build the RV32 register file, discard a write to zero and trace a signed immediate from decode to writeback.'],
    ['risc-v', 'Change one bit in a branch', 'Flip bit 13 of a RISC-V instruction and follow the new program counter all the way to a different UART byte.'],
    ['risc-v-pipeline', 'Forward a result or stall', 'Wire a five-stage CPU to resolve competing writes, wait for a load and discard a wrong-path instruction.', 'pipeline'],
    ['risc-v-xv6', 'Boot xv6 to a shell', 'Trace a serial store, translate a supervisor address and connect a RISC-V core to the devices xv6 needs to boot.']
  ]
};

export const articles = series.flatMap(group => chapters[group.id].map(([slug, title, description, demo], i, all) => ({
  date: '2026-12-29', slug, title, description, demo: demo ?? group.demo, topic: group.name,
  series: group.id, art: group.demo, number: i + 1, total: all.length
})));

export function icon(id) {
  return `<svg class="ico" aria-hidden="true"><use href="/assets/icons.svg#${id}"/></svg>`;
}

const pad = n => String(n).padStart(2, '0');
const listing = group => articles.filter(a => a.series === group.id);
export function seriesURL(group) { return '/blog/series/' + group.id + '/'; }

export function storyCard(article, heading = 'h3') {
  return `<a class="story" href="/blog/${article.slug}/"><span class="chapter-no">${pad(article.number)}</span>
    <div><${heading} class="story-title">${article.title}</${heading}><p>${article.description}</p></div>${icon('arrow')}</a>`;
}

export function seriesCard(group) {
  return `<a class="series-card" href="${seriesURL(group)}">${cover(group.demo)}
    <div class="topic">${group.level} · ${listing(group).length} parts</div>
    <h3>${group.name} ${icon('arrow')}</h3><p>${group.description}</p></a>`;
}

export function journalIndex() {
  return `<section class="wrap blog-index">
    <header class="popover-hint"><div class="cap">Engineering journal</div>
      <h1>Inside the hardware<span>.</span></h1>
      <p>Build your way from a logic gate to an operating system. Each chapter pairs a live experiment with Ruby you can run and test locally.</p>
    </header>
    <nav class="series-links" aria-label="Jump to series">${series.map(g =>
      `<a href="#${g.id}">${g.name}</a>`).join('')}</nav>
    ${series.map((group,i) => `<section class="journal-group" id="${group.id}">
      <div><a class="group-head" href="${seriesURL(group)}">${cover(group.demo)}
        <div class="topic">Series ${pad(i+1)} · ${group.level}</div>
        <h2>${group.name} ${icon('arrow')}</h2></a><p>${group.description}</p></div>
      <div>${listing(group).map(a => storyCard(a)).join('')}</div>
    </section>`).join('')}
    <div class="archive"><h2>Archive</h2>
      <a href="/blog/introducing-rhdl">Introducing RHDL <span>January 2025 ${icon('arrow')}</span></a>
    </div></section>`;
}

export function seriesPage(group) {
  const chapters = listing(group);
  const next = series[series.indexOf(group) + 1];
  return `<article class="wrap series-page">
    <header class="popover-hint"><div><div class="crumb"><a href="/blog/">Journal</a> / Series ${pad(series.indexOf(group)+1)}</div>
      <h1>${group.name}</h1><p>${group.description}</p>
      <a href="/blog/${chapters[0].slug}/" class="btn solid">Start the series ${icon('arrow')}</a>
    </div>${cover(group.demo)}</header>
    <div class="series-body"><h2>${chapters.length} chapters</h2>${chapters.map(a => storyCard(a)).join('')}
    <footer class="next-story"><span class="cap">${next ? 'Next series' : 'Explore further'}</span>
    <a href="${next ? seriesURL(next) : '/docs/'}">${next ? next.name : 'Documentation'} ${icon('arrow')}</a></footer></div>
  </article>`;
}

export function articlePage(article, body, next) {
  const group = series.find(g => g.id === article.series);
  const prev = articles[articles.indexOf(article) - 1];
  const sections = [];
  const experiment = body.match(/<circt-widget[^>]+id="([^"]+)"/)?.[1];
  body = body.replace(/<h2>(.*?)<\/h2>/g, (_, text) => {
    const id = 'section-' + (sections.length + 1);
    sections.push(`<a href="#${id}">${text.replaceAll(/<[^>]+>/g, '')}</a>`);
    return `<h2 id="${id}">${text}</h2>`;
  });
  return `<article class="essay">
    <header class="essay-head popover-hint">
      <div class="crumb"><a href="/blog/">Journal</a><span>/</span><a href="${seriesURL(group)}">${article.topic}</a>
        <span>/</span> Part ${article.number} of ${article.total}</div>
      <h1>${article.title}</h1><p>${article.description}</p>
      <div class="essay-meta"><span>${Math.max(2, Math.ceil(body.replace(/<[^>]+>/g,' ').split(/\s+/).length / 190))} min read</span>
        <a href="#${experiment}">Live circuit</a><a href="#lab">Ruby lab</a><time datetime="${article.date}">${new Date(article.date).toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })}</time></div>
    </header>
    <div class="essay-toc">
      <details><summary>In this chapter</summary><nav aria-label="In this chapter">${sections.join('')}</nav></details>
    </div>
    <div class="essay-body">${body}</div>
    <footer class="next-story">
      <span class="cap">${!next ? 'Continue exploring' : next.series === article.series ? 'Next chapter' : 'Up next · ' + next.topic}</span>
      <a href="${next ? '/blog/' + next.slug + '/' : '/docs/'}">${next ? next.title : 'Documentation'} ${icon('arrow')}</a>
      <nav aria-label="Chapter navigation">${prev ? `<a href="/blog/${prev.slug}/">← ${prev.title}</a>` : ''}
        <a href="${seriesURL(group)}">All ${article.topic} chapters</a></nav>
    </footer>
  </article>`;
}
