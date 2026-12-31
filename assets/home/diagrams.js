import { colors } from './signals.js';
import { escape, icon } from './ui.js';

// Equivalent gate network for a selected bit of the eight-bit component.
// Only the sign bit has an additional output for the signed overflow flag.
export function bitDiagram(stage, active, sign) {
  let svg = '';
  const wireColor = colors;
  const labels = ['Input A', 'Input B', 'Carry in', 'Sum', 'Carry out', 'Overflow'];
  const gate = (type, x, y, text) => {
    let p =
      type === '&'
        ? 'M0 0h38a27 27 0 0 1 0 54H0Z'
        : 'M3 0Q24 27 3 54Q44 54 66 27Q44 0 3 0Z' + (type === '⊕' ? 'M-5 0Q16 27-5 54' : '');
    return `<g transform="translate(${x} ${y})"><path d="${p}" stroke="#93b4da" stroke-width="2.15" fill="#18273b"/><text x="33" y="32" font-family="Geist" text-anchor="middle" font-size="14.8" font-weight="560" fill="#edf3ff">${text}</text></g>`;
  };
  const line = (p, on, color, selected = false) =>
    `<path d="${p}" fill="none" stroke="${selected || on ? color || '#d7e6fb' : '#61788f'}" stroke-width="${selected ? 4.1 : on ? 2.6 : 1.95}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const point = (x, y, f) => `<circle cx="${x}" cy="${y}" r="4.5" fill="${f}"/>`;
  function signal(i, x, y, k, name, p) {
    let on = stage[k],
      color = wireColor[i],
      selected = i === active;
    svg += `<g role="button" aria-pressed="${selected}" aria-label="Probe ${labels[i]}, ${on}" tabindex="0" data-pick="${i}">${line(p, on, color, selected)}
  <rect x="${x - 32}" y="${y - 13.8}" rx="4" width="64" height="27.6" fill="${selected ? color : '#111c2a'}" stroke="${color}" stroke-width="1.6"/>
  <text x="${x}" y="${y + 5}" font-family="Geist Mono" fill="${selected ? '#111c2a' : color}" font-weight="520" text-anchor="middle" font-size="15">${name} ${on}</text></g>`;
  }
  signal(0, 34, 52, 'a', 'A', 'M66 52H178M96 52V215H151');
  signal(1, 34, 82, 'b', 'B', 'M66 82H178M118 82V245H151');
  signal(2, 34, 153, 'c', 'Ci', 'M66 153H280V82H336M280 153V176H327');
  svg +=
    line('M227 67H246V52H336M246 67V146H327', stage.x) +
    line('M387 161H405V215H441', stage.p) +
    line('M213 230H260V245H441', stage.g);
  signal(3, 538, 67, 's', 'S', 'M387 67H506');
  signal(4, 538, 230, 'co', 'Co', 'M493 230H506');
  svg +=
    point(96, 52, stage.a ? wireColor[0] : '#97a7b8') +
    point(118, 82, stage.b ? wireColor[1] : '#97a7b8') +
    point(280, 153, stage.c ? wireColor[2] : '#97a7b8') +
    point(246, 67, stage.x ? '#d7e6fb' : '#97a7b8');
  svg +=
    gate('⊕', 163, 40, 'XOR') +
    gate('&', 151, 203, 'AND') +
    gate('⊕', 321, 40, 'XOR') +
    gate('&', 321, 134, 'AND') +
    gate('≥1', 427, 203, 'OR');
  if (sign) {
    // A signed result overflows when the two carries at bit 7 differ.
    // This is equivalent to the sign test in ripple_carry_adder.rb.
    const input = wireColor[2],
      output = wireColor[4];
    svg +=
      line('M77 153V302H441', stage.c, input, active === 2) +
      point(77, 153, stage.c || active === 2 ? input : '#97a7b8');
    svg +=
      line('M500 230V270H373V332H441', stage.co, output, active === 4) +
      point(500, 230, stage.co || active === 4 ? output : '#97a7b8');
    svg += gate('⊕', 427, 290, 'XOR');
    signal(5, 538, 317, 'overflow', 'OV', 'M493 317H506');
  }
  return `<svg viewBox="-2 8 578 ${sign ? 349 : 278}" role="group" aria-label="Full adder schematic">${svg}</svg>`;
}

// The target comes from the selected clock's address, not the workload.
function busTarget(key, address) {
  if (key === 'gameboy') return ['LCD', '160 × 144'];
  if (key === 'riscv') {
    if (address >= 0x10000000 && address < 0x10000008) return ['UART', '16550A'];
    return ['Data bus', 'RV32'];
  }
  if (key === 'mos6502') {
    if (address < 0x100) return ['RAM', 'Zero page'];
    if (address < 0x200) return ['RAM', 'Stack'];
    if (address >= 0x2000 && address < 0x6000) return ['RAM', 'HGR'];
    if (address >= 0xd000) return ['ROM', 'Firmware'];
    if (address >= 0xc000) return ['I/O', 'Mapped'];
  } else if (address >= 0x800 && address < 0xf80) {
    return ['RAM', 'Text page'];
  }
  return ['RAM', '64 KiB'];
}

function activity(key, row) {
  if (key === 'gameboy') return ['HBLANK', 'VBLANK', 'OAM', 'PIXELS'][row[1]];
  if (key === 'mos6502') return row[0] ? 'READ' : 'WRITE';
  if (row[0]) return 'WRITE';
  return row[3] ? 'READ' : 'IDLE';
}

// Show the active interface, with internal debug signals in the watch strip.
export function systemDiagram(selection) {
  const model = selection.board;
  const mos = model.key === 'mos6502',
    gb = model.key === 'gameboy';
  const pins = selection.record.pins,
    row = selection.row;
  const [label, small] = busTarget(model.key, row[1]);
  const state = activity(model.key, row);
  const names = gb
    ? ['LCD enable', 'LCD mode', 'Pixel data', 'Pixel clock']
    : mos
      ? ['Bus control', 'Address bus', 'Data bus', 'Opcode fetch']
      : ['Write control', 'Address bus', 'Write data', 'Read control'];
  const ports = gb
    ? ['CE', 'Mode', 'Data', 'CLK']
    : mos
      ? ['R/W', 'Addr', 'Data', 'SYNC']
      : ['WE', 'Addr', 'Data', 'RE'];
  const textAt = (x, y, v, color = '#eff6ff', size = 17, anchor = 'middle', mono = false) =>
    `<text x="${x}" y="${y}" font-family="${mono ? 'Geist Mono' : 'Geist'}" font-weight="510" text-anchor="${anchor}" font-size="${size}" fill="${color}">${escape(v)}</text>`;
  const ground = '#1b2b3c',
    edge = '#7288a1',
    light = '#b7c9df';
  let markup = textAt(89, 23, gb ? 'Video controller' : model.name, light, 17.7);
  markup += `<rect x="457" y="6" width="143" height="${mos ? 230 : 292}" stroke="${edge}" stroke-width="1.25" fill="${ground}" rx="6"/>`;
  markup += textAt(529, 30, label, '#edf4fc', 22.5) + textAt(529, 49, small, light, 14.9);
  markup += textAt(529, 171, state, state === 'IDLE' ? light : colors[2], 15.3, 'middle', true);
  for (let n = 0; n < 4; n++) {
    const y = 65 + 67 * n,
      color = colors[n],
      active = selection.probe === n,
      inbound = mos && n === 2 && row[0],
      debug = mos && n === 3;
    const st = active ? 3.3 : 1.7;
    const value = selection.value(n);
    markup += `<g tabindex="0" role="button" aria-label="Probe ${pins[n]}, ${value}" aria-pressed="${active}" data-pick="${n}">
   <rect x="3" y="${y - 34}" width="450" height="65" fill="transparent"/>
   <rect x="4" y="${y - 23}" width="169" height="46" rx="5" stroke="${active ? color : edge}" stroke-width="${active ? 2 : 1.15}" fill="${ground}"/>
   ${textAt(88, y + 6, names[n], '#eff4ff', 17.4)}
   ${active ? `<path d="M173 ${y}H457" stroke="${color}" opacity=".15" stroke-width="11"/>` : ''}
   <path d="M173 ${y}H457" stroke="${color}" stroke-width="${st}" fill="none"/>
   <circle cx="198" cy="${y}" r="5.8" stroke-width="2" stroke="${color}" fill="${active ? color : '#0f171f'}"/>
   <path d="M${inbound ? 173 : 457} ${y}l${inbound ? 9 : -9} -5v10Z" fill="${color}"/>
   ${textAt(194, y - 13, pins[n], color, 15.7, 'start', true)}
   ${textAt(441, y - 13, value, active ? '#fff' : color, 15.7, 'end', true)}
   ${textAt(467, y + 5, debug ? 'SYNC probe' : ports[n], color, 14.5, 'start', true)}
   ${model.widths[n] === 1 ? '' : `<path d="M397 ${y + 6}l8 -12" stroke="${color}" stroke-width="1.6"/>${textAt(407, y + 20, model.widths[n], light, 13.7, 'start', true)}`}
  </g>`;
  }
  return `<svg viewBox="0 0 605 308" aria-label="${model.name} ${gb ? 'display' : 'bus'} connections" role="group">${markup}</svg>`;
}
export function watchStrip(selection) {
  const pins = selection.record.pins;
  return `<div class="pin-strip"><span>${icon('search')} Watches</span>${pins
    .slice(4)
    .map(
      (name, j) =>
        `<button data-pick="${4 + j}" style="--trace:${colors[4 + j]}" aria-pressed="${selection.probe === 4 + j}">${name} <b>${selection.value(j + 4)}</b></button>`
    )
    .join('')}</div>`;
}
