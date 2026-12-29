// Predict both outcomes from the RAM in the widget. Only the last row
// uses the completed bus reads and PC sampled from the processor.
const jump = document.getElementById('jump');
const diagram = document.querySelector('.mos-page');
const hex = (value, width = 2) => '$' + value.toString(16).toUpperCase().padStart(width, '0');
const word = (high, low) => hex((high << 8) | low, 4);
const label = (name, value) => {
  diagram.querySelector('[data-mos-' + name + ']').textContent = value;
};

jump.addEventListener('sample', ({ detail: { pins, ticks } }) => {
  const direct = pins.program === 1;
  diagram.querySelector('[data-mos-bypass]').hidden = !direct;
  diagram.querySelector('.mos-circuit').hidden = direct;
  diagram.querySelector('figcaption').hidden = direct;
  if (direct) return;
  const pointer = 0x1200 + pins.pointer;
  const wrap = pins.pointer === 0xff;
  const second = wrap ? 0x1200 : pointer + 1;
  const ram = address => pins['m' + address.toString(16)];
  const low = ram(pointer);

  diagram.dataset.wrap = String(wrap);
  for (const button of diagram.querySelectorAll('[data-control="pointer"]')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.value) === pins.pointer));
  }
  label('pointer', hex(pointer));
  label('low', hex(low));
  label('sum', hex(pointer + 1));
  label('condition', wrap ? 'Yes' : 'No');
  label('next', hex(second));
  label('high', hex(ram(second)));
  label('linear', word(ram(pointer + 1), low));
  label('actual', word(ram(second), low));

  const replay = diagram.querySelector('[data-control="seek"]');
  replay.dataset.value = ticks === 7 ? '4' : '7';
  replay.textContent = ticks === 7 ? 'Rewind lookup' : 'Finish jump';
  const read = ticks >= 6 ? 'CPU read ' + hex(pins.addr6, 4) : 'Waiting for the high byte';
  label('reading', ticks === 7 ? read + ' · PC ' + hex(pins.pc, 4) : read);
});
