import { escape, hex, icon } from './ui.js';

function serialConsole(selection) {
  // The byte is sent at the centre of the window. At an earlier sample
  // the console still ends at the previous byte.
  const end = selection.event.offset - Number(selection.slot < selection.middle);
  const lines = selection.record.text.slice(0, end).replaceAll('\r', '').split('\n');
  const rows = lines.map((line, i) => {
    const prefix = line.indexOf(':');
    let text = escape(line);
    if (!i) text = '<strong>' + text + '</strong>';
    else if (prefix > 0 && prefix < 30)
      text = '<b>' + escape(line.slice(0, prefix + 1)) + '</b>' + escape(line.slice(prefix + 1));
    return '<div>' + text + (i === lines.length - 1 ? '<i></i>' : '') + '</div>';
  });
  return `<div class="boot-text" tabindex="0" role="region" aria-label="Linux boot log">${rows.join('')}</div>`;
}

function textDisplay(selection, playing) {
  // The overview lets readers pick a write from the completed image. Once
  // they replay or scrub, keep the actual partial display even when paused.
  const content = selection.record.lines
    .map((line, i) => {
      const visible = selection.overview ? line : line.slice(0, Math.max(0, selection.loc - i * 80 + 1));
      if (!visible) return '';
      return `<text x="23" y="${53 + 22.83 * i}" textLength="${visible.length * 9.45}"
      lengthAdjust="spacingAndGlyphs" fill="currentColor">${escape(visible)}</text>`;
    })
    .join('');
  const col = selection.loc % 80,
    row = Math.floor(selection.loc / 80);
  const cursor = playing
    ? ''
    : `<g transform="translate(${28 + col * 9.45} ${46 + row * 22.83})">
    <rect x="-5" y="-12" width="11" height="23" rx="1" fill="white"/>
    <circle r="27" fill="none" stroke="white" stroke-width="3.5"/>
    <path d="M-50 0h20m60 0h20M0 -50v20m0 60v20" fill="none" stroke="white" stroke-width="2.5"/></g>`;
  return `<div class="crt-case">
    <img src="/assets/home/crt.webp" width="1840" height="1484" alt="">
    <div class="crt-glass pick">
      <svg viewBox="0 0 800 615" preserveAspectRatio="none" id="text-display" role="img"
        font-family="Geist Mono" font-size="20.5" font-weight="625"
        aria-label="Mandelbrot text display, row ${row + 1}, column ${col + 1}">${content}${cursor}</svg>
    </div>
  </div>`;
}

function output(selection, playing) {
  if (selection.board.key === 'riscv') return serialConsole(selection);
  if (selection.board.key === 'cpu') return textDisplay(selection, playing);
  const lcd = selection.board.key === 'gameboy';
  return `<div class="device-frame ${lcd ? 'dmg-output' : 'mos-output'}">
    <img width="${lcd ? 160 : 280}" height="${lcd ? 144 : 192}" src="${selection.event.screen}"
      alt="${selection.board.task} · ${selection.cue[1]} · ${selection.board.sub}">
  </div>`;
}

function registers(selection) {
  const char = v => ({ 10: 'LF', 13: 'CR', 32: 'SP' })[v] || String.fromCharCode(v);
  switch (selection.board.key) {
    case 'cpu':
      return [
        ['Row', Math.floor(selection.loc / 80) + 1],
        ['Column', (selection.loc % 80) + 1],
        ['Address', '$' + hex(selection.loc + 0x800, 4)],
        ['Character', char(selection.event.value)]
      ];
    case 'mos6502':
      return [
        ['PC', selection.value(4)],
        ['A', selection.value(5)],
        ['X', selection.value(6)],
        ['Y', selection.value(7)]
      ];
    case 'riscv':
      return [
        ['PC', selection.value(4)],
        ['UART', '16550A'],
        ['TX byte', '0x' + hex(selection.event.value)],
        ['ASCII', char(selection.event.value)]
      ];
    case 'gameboy':
      return [
        ['PC', selection.value(4)],
        ['Opcode', selection.value(6)],
        ['Line', selection.row[7]],
        ['Joypad', selection.value(5)]
      ];
  }
}

export function pane(kind, title, detail) {
  return `<div class="pane-title">${icon(kind)}${title}<span>${detail}</span></div>`;
}

export function displayPane(selection, playing) {
  const board = selection.board;
  const expand = `<button class="widen-trace" data-act="widen">Waveforms ${icon('right')}</button>`;
  const values = registers(selection).map(([name, v]) => `<div><span>${name}</span><b>${escape(v)}</b></div>`);
  return `<div class="output-grid">
    <div class="screen-pane">
      ${pane(board.key === 'riscv' ? 'terminal' : 'desktop', board.heading, selection.overview ? 'Overview · ' + board.sub : board.sub)}
      <div class="display-area">${output(selection, playing)}</div>
    </div>
    <div class="signal-pane">
      ${pane('wave', 'Runner signals', expand)}
      <div class="wave-host"></div>
      ${pane('terminal', 'State', board.task)}
      <div class="lab-state">${values.join('')}</div>
    </div>
  </div>`;
}
