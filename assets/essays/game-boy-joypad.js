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
