function showJoypad(figure) {
  const selectors = figure.querySelectorAll('[data-select]');
  const switches = figure.querySelectorAll('[data-bit]');
  const hex = n => '$' + n.toString(16).toUpperCase().padStart(2, '0');
  let selected = 0x20;
  let joystick = 0xfe;

  function paint() {
    // Same combinational logic as gameboy.rb. Pull a masked row high,
    // then AND the rows and add the selection bits and fixed high bits from gb.rb.
    const directions = selected & 0x10 ? 0x0f : joystick & 0x0f;
    const actions = selected & 0x20 ? 0x0f : joystick >> 4;
    const lines = directions & actions;
    const data = 0xc0 | selected | lines;
    for (const b of selectors) b.setAttribute('aria-pressed', String(Number(b.dataset.select) === selected));
    for (const row of figure.querySelectorAll('[data-row]')) {
      const masked = (selected >> Number(row.dataset.row)) & 1;
      row.querySelector('span b').textContent = masked;
      row.classList.toggle('gb-masked', Boolean(masked));
    }
    for (const button of switches) {
      const level = (joystick >> Number(button.dataset.bit)) & 1;
      button.querySelector('b').textContent = level;
      button.setAttribute('aria-pressed', String(level === 0));
    }
    figure.querySelectorAll('.gb-lines b').forEach((el, i) => {
      const level = (lines >> (3 - i)) & 1;
      el.textContent = level;
      el.classList.toggle('gb-low', level === 0);
    });
    figure.querySelector('[data-joystick]').textContent = hex(joystick);
    document.querySelector('[data-gb-replay]').dataset.value = String(joystick ^ 255);
    figure.querySelector('[data-binary]').textContent = '11 ' + (selected >> 4).toString(2).padStart(2, '0')
      + ' ' + lines.toString(2).padStart(4, '0');
    figure.querySelector('[data-hex]').textContent = hex(data);
  }
  for (const button of selectors) {
    button.addEventListener('click', () => {
      selected = Number(button.dataset.select);
      paint();
    });
  }
  for (const button of switches) {
    button.addEventListener('click', () => {
      joystick ^= 1 << Number(button.dataset.bit);
      paint();
    });
  }
  paint();
}

document.querySelectorAll('.gb-pad').forEach(showJoypad);

// Every wake replay starts with both rows selected. The mask calculator
// changes only the physical switches passed to the fixture.
const result = document.querySelector('[data-wake-check]');
let requested;
for (const button of document.querySelectorAll('[data-control="wake"]')) {
  button.addEventListener('click', () => {
    requested = Number(button.dataset.value) ^ 255;
    result.textContent = 'Replaying through dot 176…';
  });
}
document.querySelector('#machine').addEventListener('sample', ({ detail: { ticks, pins } }) => {
  // The widget may republish the previous dot while processing a new replay.
  if (requested === undefined || ticks !== 176 || pins.joystick !== requested) return;
  const { joystick, pc, debug_acc: acc } = pins;
  const hex = (n, width = 2) => '$' + n.toString(16).toUpperCase().padStart(width, '0');
  const awake = requested !== 0xff;
  const valid = pc === (awake ? 10 : 8) && acc === (awake ? 0x5a : 0xff);
  result.textContent = (valid ? 'Pass' : 'Mismatch') + ' at dot 176. Joystick ' + hex(joystick)
    + ', PC ' + hex(pc, 4) + ', A ' + hex(acc) + '.';
  requested = undefined;
});
