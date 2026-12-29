const jump = document.getElementById('jump');
const panel = document.querySelector('.mos-page');
const hex = (value, width = 2) => '$' + value.toString(16).toUpperCase().padStart(width, '0');
const word = (high, low) => hex((high << 8) | low, 4);
const label = (name, value) => {
  panel.querySelector('[data-mos-' + name + ']').textContent = value;
};

jump.addEventListener('sample', ({ detail: { pins, ticks } }) => {
  const direct = pins.program === 1;
  panel.querySelector('[data-mos-bypass]').hidden = !direct;
  panel.querySelector('.mos-circuit').hidden = direct;
  panel.querySelector('figcaption').hidden = direct;
  if (direct) return;
  const pointer = 0x1200 + pins.pointer;
  const second = 0x1200 + ((pins.pointer + 1) & 255);
  const ram = address => pins['m' + address.toString(16)];

  for (const button of panel.querySelectorAll('[data-control="pointer"]')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.value) === pins.pointer));
  }

  // Both expectations are calculated from the current RAM image.
  label('pointer', hex(pointer));
  label('sum', hex(pointer + 1));
  label('linear', word(ram(pointer + 1), ram(pointer)));
  label('base', hex(pointer));
  label('wrapped', hex(second));
  label('expected', word(ram(second), ram(pointer)));

  // Only report values observed on the CPU's pins after the relevant read.
  label('first', ticks >= 5 ? hex(pins.addr5, 4) : '—');
  label('low', ticks >= 5 ? hex(pins.data5) : '—');
  label('next', ticks >= 6 ? hex(pins.addr6, 4) : '—');
  label('high', ticks >= 6 ? hex(pins.data6) : '—');
  label('actual', ticks === 7 ? hex(pins.pc, 4) : '—');

  const replay = panel.querySelector('[data-control="seek"]');
  replay.dataset.value = ticks === 7 ? '4' : '7';
  replay.textContent = ticks === 7 ? 'Rewind lookup' : 'Finish jump';
  const passed = pins.addr5 === pointer && pins.addr6 === second &&
    pins.data5 === ram(pointer) && pins.data6 === ram(second) &&
    pins.pc === ((ram(second) << 8) | ram(pointer));
  label('reading', ticks < 7 ? 'Read ' + ticks + ' of 7' :
    passed ? 'NMOS reads and PC match' : 'NMOS read or PC mismatch');
});
