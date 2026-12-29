import { cover } from './plates.mjs';

// This order is the suggested reading path. A project can also be read on its own.
export const series = [
  { id: 'foundations', name: 'Digital logic', demo: 'gates', level: 'Circuits',
    description: 'Implement combinational logic and clocked registers in Ruby. Verify each circuit against a truth table or a sequence of clock edges.' },
  { id: 'cpu8', name: 'CPU8', demo: 'cpu', level: 'Processor',
    description: 'Implement an eight-bit accumulator, trace instruction execution and test the memory interface with a text display.' },
  { id: 'mos-6502', name: 'MOS 6502', demo: 'mos6502', level: 'Processor',
    description: 'Decode both forms of JMP and trace each operand read to reproduce the original 6502’s page-wrap behavior.' },
  { id: 'apple-ii', name: 'Apple II', demo: 'apple2', level: 'Computer',
    description: 'Connect the 6502 to text RAM and a PS/2 keyboard controller. Verify display writes on the board’s address and data buses.' },
  { id: 'game-boy', name: 'Game Boy', demo: 'gameboy', level: 'Handheld',
    description: 'Trace the SM83 instruction cycle, test joypad wake-up and verify LCD output by replaying input from a saved machine state.' },
  { id: 'risc-v', name: 'RISC-V', demo: 'riscv', level: 'System',
    description: 'Test RV32 instruction execution and pipeline hazards, then inspect address translation and serial I/O on a system that boots xv6.' }
];

const chapters = {
  foundations: [
    ['gates', 'Truth tables for combinational logic', 'Drive every input pair through six logic gates and use the results to verify a one-bit equality comparator.', 'gates'],
    ['full-adder', 'Carry propagation in a four-bit adder', 'Build a full adder from two half adders, test all eight input vectors and connect four stages in series.', 'adder'],
    ['counter', 'Clock edges and asynchronous reset', 'Implement a four-bit counter and check rollover, register updates and reset between rising edges.', 'counter']
  ],
  cpu8: [
    ['cpu8-alu', 'Carry and signed overflow in the CPU8 ALU', 'Test the arithmetic flags independently, then trace the ALU output through the accumulator’s write enable.'],
    ['cpu8', 'Tracing CPU8 memory writes over 21 clocks', 'Step through a six-instruction program and verify a store even when the destination byte stays at zero.'],
    ['cpu8-display', 'Memory-mapped text output on CPU8', 'Construct a 16-bit display address from two bytes and verify the indirect store at a selected row and column.']
  ],
  'mos-6502': [
    ['mos-6502-decoder', 'Decoding JMP opcodes on the MOS 6502', 'Compare the control signals and bus cycles for absolute ($4C) and indirect ($6C) jumps.'],
    ['mos-6502-fetch', 'Operand fetch timing on the MOS 6502', 'Use the address bus and register enables to distinguish repeated reads of $8001 from the edge that latches the operand.'],
    ['mos-6502', 'Page wrap in 6502 indirect jumps', 'Compare the measured bus reads for pointers at $12FE and $12FF. Check the source of the high byte and the final program counter.']
  ],
  'apple-ii': [
    ['apple-ii-bus', 'Indexed stores on the Apple II bus', 'Trace STA absolute,X from the 6502 instruction decoder to the address, data and write enable pins on the board.'],
    ['apple-ii', 'Mapping Apple II text memory', 'Derive the address of each character cell and account for the 64 bytes outside the visible text rows.'],
    ['apple-ii-keyboard', 'PS/2 keyboard input on the Apple II', 'Send an eleven-bit frame through the keyboard controller and verify that the 6502 reads the key before clearing the strobe.']
  ],
  'game-boy': [
    ['game-boy-cpu', 'Instruction fetch on the Game Boy SM83', 'Step the CPU one dot at a time and identify the clock phase that loads the instruction register from the boot ROM.'],
    ['game-boy-joypad', 'Game Boy joypad input and STOP wake-up', 'Decode the active-low switch matrix and verify that a button press restarts the CPU clock and resumes execution.'],
    ['game-boy-lcd', 'Game Boy LCD scanout and pixel timing', 'Decode tile bitplanes, apply the palette and compare the expected shades with pixels emitted by the display controller.'],
    ['game-boy', 'Deterministic input replay on the Game Boy', 'Restore two boards from one checkpoint. Hold Right on one board and compare all 23,040 pixels after each frame.']
  ],
  'risc-v': [
    ['risc-v-registers', 'RISC-V register writeback and x0', 'Implement the RV32 register file, verify that x0 ignores writes and trace a sign-extended immediate through writeback.'],
    ['risc-v', 'Signed and unsigned branches in RISC-V', 'Run BLT and BLTU with identical operands and compare the branch decision, next program counter and UART output.'],
    ['risc-v-pipeline', 'Forwarding and stalls in a RISC-V pipeline', 'Resolve competing register writes, stall on a load-use hazard and flush instructions after a branch.', 'pipeline'],
    ['risc-v-xv6', 'Booting xv6 on RISC-V with Sv32 paging', 'Trace a UART store through two page table reads, test a write permission fault and verify shell I/O after boot.']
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
    <header class="popover-hint"><div class="cap">Engineering blog</div>
      <h1>Hardware design and simulation</h1>
      <p>Six implementation series cover digital logic, processors and complete systems. Each article includes a simulator, a Ruby implementation and tests you can run locally.</p>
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
    <header class="popover-hint"><div><div class="crumb"><a href="/blog/">Blog</a> / Series ${pad(series.indexOf(group)+1)}</div>
      <h1>${group.name}</h1><p>${group.description}</p>
      <a href="/blog/${chapters[0].slug}/" class="btn solid">Start the series ${icon('arrow')}</a>
    </div>${cover(group.demo)}</header>
    <div class="series-body"><h2>${chapters.length} chapters</h2>${chapters.map(a => storyCard(a)).join('')}
    <footer class="next-story"><span class="cap">${next ? 'Next series' : 'Reference'}</span>
    <a href="${next ? seriesURL(next) : '/docs/'}">${next ? next.name : 'Documentation'} ${icon('arrow')}</a></footer></div>
  </article>`;
}

export function articlePage(article, body, next) {
  const group = series.find(g => g.id === article.series);
  const prev = articles[articles.indexOf(article) - 1];
  const runner = ['cpu','mos6502','apple2','gameboy','riscv'].includes(article.demo) ? article.demo : '';
  const fullSimulator = runner ? `<a href="/simulator/?runner=${runner}">Open ${article.topic} simulator ${icon('diagonal')}</a>` : '';
  const sections = [];
  const experiment = body.match(/<circt-widget[^>]+id="([^"]+)"/)?.[1];
  body = body.replace(/<h2>(.*?)<\/h2>/g, (_, text) => {
    const id = 'section-' + (sections.length + 1);
    sections.push(`<a href="#${id}">${text.replaceAll(/<[^>]+>/g, '')}</a>`);
    return `<h2 id="${id}">${text}</h2>`;
  });
  return `<article class="essay">
    <header class="essay-head popover-hint">
      <div class="crumb"><a href="/blog/">Blog</a><span>/</span><a href="${seriesURL(group)}">${article.topic}</a>
        <span>/</span> Part ${article.number} of ${article.total}</div>
      <h1>${article.title}</h1><p>${article.description}</p>
      <div class="essay-meta"><span>${Math.max(2, Math.ceil(body.replace(/<[^>]+>/g,' ').split(/\s+/).length / 190))} min read</span>
        <a href="#${experiment}">Live model</a><a href="#lab">Ruby tests</a>${fullSimulator}<time datetime="${article.date}">${new Date(article.date).toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })}</time></div>
    </header>
    <div class="essay-toc">
      <details><summary>In this chapter</summary><nav aria-label="In this chapter">${sections.join('')}</nav></details>
    </div>
    <div class="essay-body">${body}</div>
    <footer class="next-story">
      <span class="cap">${!next ? 'Reference' : next.series === article.series ? 'Next chapter' : 'Next series · ' + next.topic}</span>
      <a href="${next ? '/blog/' + next.slug + '/' : '/docs/'}">${next ? next.title : 'Documentation'} ${icon('arrow')}</a>
      <nav aria-label="Chapter navigation">${prev ? `<a href="/blog/${prev.slug}/">← ${prev.title}</a>` : ''}
        <a href="${seriesURL(group)}">All ${article.topic} chapters</a></nav>
    </footer>
  </article>`;
}
