import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { escape } from './source.mjs';
import { bookURL, chapters } from './books.mjs';
import { highlight } from './highlight.mjs';
import { spine } from './home-covers.mjs';
import { icon } from '../assets/home/ui.js';
import { bits, initial, presets, sevenSegment } from '../assets/home/adder.js';
import { machines, simulator } from '../assets/home/recordings.js';

const views = [
  ['simulation', 'Simulation', 'desktop'],
  ['waveforms', 'Waveforms', 'wave'],
  ['schematic', 'Schematic', 'circuit']
];

function tabs(id, label) {
  return `<div class="demo-tabs" role="tablist" aria-label="${label}">${views
    .map(
      ([key, title, glyph], i) =>
        `<button id="${id}-tab-${key}" role="tab" data-view="${key}" tabindex="${i ? -1 : 0}"
      aria-selected="${i === 0}" aria-controls="${id}-view-${key}">${icon(glyph)}<span>${title}</span></button>`
    )
    .join('')}</div>`;
}

function keys(row) {
  const operands = ['a', 'b'].map(bus => {
    const label = bus.toUpperCase();
    return `<div class="adder-line"><label for="bus-${bus}">${label}</label>
      ${bits
        .map(
          bit => `<button class="adder-cap" data-key="${bus}${bit}" aria-label="Input ${label}, bit ${bit}"
        aria-pressed="${Boolean(row[bus] & (1 << bit))}"></button>`
        )
        .join('')}
      <input aria-label="Input ${label}, decimal" value="${row[bus]}" id="bus-${bus}" data-bus="${bus}"
        inputmode="numeric" maxlength="3" pattern="[0-9]{1,3}" autocomplete="off">
    </div>`;
  });
  return `<div class="adder-line adder-power"><span></span>${bits.map(bit => `<span>2<sup>${bit}</sup></span>`).join('')}<b>DEC</b></div>
    ${operands.join('')}
    <div class="adder-line adder-sum"><b>Σ</b>${bits
      .map(bit => {
        const value = (row.total >> bit) & 1;
        return `<button data-digit="${bit}" class="adder-lamp${value ? ' lit' : ''}" aria-label="Inspect sum bit ${bit}"><i></i>${value}</button>`;
      })
      .join('')}<span id="adder-total">${row.total}</span></div>`;
}

// Pull the definitions straight from the same circt-rb checkout as the simulator.
async function source(web, name, note) {
  const path = 'gems/circt-components/lib/rhdl/hdl/arithmetic/' + name + '.rb';
  const ruby = await readFile(join(web, '..', 'circt-rb', path), 'utf8');
  return `<div class="source-excerpt" data-source="${name}" hidden>
    <p>${note}</p>
    ${highlight(ruby, name + '.rb')}
    <div class="source-links">
      <a class="plain" href="https://github.com/circtio/circt-rb/blob/main/${path}">${name}.rb ${icon('out')}</a>
      <button data-copy-text class="plain"><svg class="ico" aria-hidden="true"><use href="/assets/icons.svg#copy"/></svg><span aria-live="polite">Copy source</span></button>
    </div>
  </div>`;
}

// Each selection can open a real editable checkpoint in the published widget.
const traces = {
  'digital-logic': [
    'cpu',
    'wrap',
    'write',
    'Start with gates and registers. Follow a four-byte program through a processor to see how a clock edge controls a memory write.'
  ],
  cpu8: [
    'cpu',
    'checksum',
    'display',
    'Trace instruction fetch, arithmetic and branching as an eight-bit processor checks a sum and writes the result to a text display.'
  ],
  'mos-6502': [
    'mos6502',
    'checksum',
    'exit',
    'Follow a subroutine call through the 6502. Inspect the stack, the accumulator and the memory bus as the program returns to its caller.'
  ],
  'apple-ii': [
    'apple2',
    'echo',
    'write',
    'Follow a keystroke from the keyboard to video memory. Trace the bus cycles that let the 6502 share RAM with the display.'
  ],
  'game-boy': [
    'gameboy',
    'palette',
    'pixels',
    'Trace a button press from the joypad to the LCD. Inspect tile data, the palette register and the timing of each pixel.'
  ],
  'risc-v-linux': [
    'riscv',
    'echo',
    'transmit',
    'Follow a byte through a 32-bit processor, from a serial input register to the output pin. Then trace the Linux boot process on the same architecture.'
  ]
};
const volume = book => `Vol. ${String(book.number).padStart(2, '0')}   /   ${chapters(book).length} chapters`;

function choice(book, selected) {
  const [demo, preset, checkpoint, summary] = traces[book.slug];
  return `<div data-book="${book.slug}" data-label="${volume(book)}"${selected ? '' : ' hidden'}>
    <h3>${escape(book.name)}</h3><p>${summary}</p>
    <div class="act">
      <a class="btn small" href="${bookURL(book)}">Open book ${icon('right')}</a>
      <button class="x-link" data-demo="${demo}" data-preset="${preset}" data-checkpoint="${checkpoint}"
        aria-controls="reading" aria-expanded="false">Program trace ${icon('down')}</button>
    </div>
  </div>`;
}

export async function homepage(template, books, web) {
  const selected = books.at(-1);
  const start = initial.at(-1);
  const sections = {
    circuitTabs: tabs('circuit', 'Circuit simulation views'),
    keys: keys(start),
    digits: sevenSegment(start.total),
    presets: presets
      .map(([a, b, label], i) => `<button data-template="${i}">${label} <span>${a} + ${b}</span></button>`)
      .join(''),
    source:
      (await source(
        web,
        'full_adder',
        'Two XOR gates compute one sum bit. If both inputs are high, the stage generates a carry. If exactly one is high, the stage passes on the incoming carry.'
      )) +
      (await source(
        web,
        'ripple_carry_adder',
        'The low eight bits hold the sum. The ninth bit is carry. The sign check in this component is equivalent to comparing the carries into and out of bit 7.'
      )),
    systemTabs: tabs('system', 'System views'),
    machines: machines
      .map(
        ({ id, key, name, task }, i) =>
          `<button id="board-${id}" role="tab" aria-selected="${i === 0}" data-machine="${id}" tabindex="${i ? -1 : 0}"
        aria-controls="system-console">${icon(key)}<span><b>${name}</b><small>${task}</small></span></button>`
      )
      .join(''),
    systemLinks: machines
      .map(machine => `<a href="${escape(simulator(machine))}">${machine.name} · ${machine.task}</a>`)
      .join(' '),
    bookLinks: books.map(book => `<a href="${bookURL(book)}">${escape(book.name)}</a>`).join(''),
    spines: books.map(book => spine(book, book === selected)).join(''),
    volume: volume(selected),
    choices: books.map(book => choice(book, book === selected)).join('')
  };
  return template.replace(/{{(icon:)?(\w+)}}/g, (_, glyph, name) => {
    if (glyph) return icon(name);
    if (!Object.hasOwn(sections, name)) throw new Error('Missing homepage section ' + name);
    return sections[name];
  });
}
