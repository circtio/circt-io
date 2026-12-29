const machine = document.getElementById('machine');
const note = document.querySelector('[data-alu-note]');
let operands = { lhs: 127, rhs: 1 };

const rows = Array.from(document.querySelectorAll('[data-alu-bits]'), row => {
  const pin = row.dataset.aluBits;
  const sum = pin === 'alu__result';
  const cells = Array.from({ length: 8 }, (_, index) => {
    const bit = 7 - index;
    const el = document.createElement(sum ? 'span' : 'button');
    if (!sum) {
      el.type = 'button';
      el.setAttribute('aria-label', (pin === 'lhs' ? 'First' : 'Second') + ' byte, bit ' + bit);
      el.addEventListener('click', () => {
        operands[pin] ^= 1 << bit;
        machine.control(pin, operands[pin]);
        machine.control('seek', 15);
      });
    }
    row.append(el);
    return { el, bit };
  });
  return { pin, cells, sum };
});

function render(pins, ticks) {
  operands = { lhs: pins.lhs, rhs: pins.rhs };
  for (const { pin, cells, sum } of rows) {
    for (const { el, bit } of cells) {
      const value = (pins[pin] >> bit) & 1;
      el.textContent = sum && ticks !== 15 ? '·' : String(value);
      if (!sum) el.setAttribute('aria-pressed', String(Boolean(value)));
    }
  }
  note.textContent = ticks === 15 ?
    'Unsigned ' + pins.alu__result + ' · Signed ' + ((pins.alu__result << 24) >> 24) +
    ' · Carry ' + pins.alu__cout + ' · Overflow ' + pins.alu__overflow :
    'Clock ' + ticks + ' · Toggle an input bit or seek to clock 15 to sample the ALU.';
}

render(operands, 0);
machine.addEventListener('sample', ({ detail }) => render(detail.pins, detail.ticks));
