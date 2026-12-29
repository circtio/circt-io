import { gameBoy, regionAt } from './recordings.js';

const { upper, lower, firstFrame, lastOffset } = gameBoy;

function showComparison(figure) {
  const slider = figure.querySelector('input');
  const chart = figure.querySelector('.gb-bars');
  const jumps = figure.querySelectorAll('[data-jump]');
  const length = lastOffset + 1;
  slider.max = lastOffset;

  function bar(x, y, height, type) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    el.setAttribute('x', (x + 0.12) / length * 100 + '%');
    el.setAttribute('y', y);
    el.setAttribute('width', 0.76 / length * 100 + '%');
    el.setAttribute('height', height);
    el.setAttribute('class', type);
    chart.append(el);
    return el;
  }
  // Shared baseline. One vertical unit represents five differing pixels.
  const cursor = bar(0, 0, 126, 'gb-cursor');
  for (let i = 0; i < length; i++) {
    const low = regionAt(lower, i)[1] / 5;
    const high = regionAt(upper, i)[1] / 5;
    bar(i, 126 - low, low, 'gb-lower');
    bar(i, 126 - low - high, high, 'gb-upper');
  }

  function drawBounds(selector, [, count, x = 0, y = 0, width = 0, height = 0]) {
    const box = figure.querySelector('.gb-bounds .gb-' + selector);
    for (const [attribute, value] of Object.entries({ x, y, width, height })) {
      box.setAttribute(attribute, value);
    }
    figure.querySelector('[data-' + selector + ']').textContent = count;
    return count;
  }

  function inspect(frame) {
    slider.value = frame;
    const i = slider.valueAsNumber;
    const high = drawBounds('upper', regionAt(upper, i));
    const low = drawBounds('lower', regionAt(lower, i));
    cursor.setAttribute('x', (i + 0.12) / length * 100 + '%');
    for (const button of jumps) button.setAttribute('aria-pressed', String(i === Number(button.dataset.jump)));
    figure.querySelector('[data-offset]').textContent = '+' + i;
    figure.querySelector('[data-frame]').textContent = 'Frame ' + (firstFrame + i);
    figure.querySelector('[data-total]').textContent = (high + low) + ' different pixels';
    figure.querySelector('[data-comparison]').textContent = i === 0
      ? 'Both runs begin with the very same picture. All 23,040 pixels match.'
      : i < 7 ? 'All 338 differences lie in the bottom band. Every pixel in the top 120 rows still matches.'
      : i === 7 ? 'For the first time, 120 pixels differ around the prince. The bottom band still accounts for 338 more.'
      : high + ' pixels differ in the upper region. The bottom band still contributes the same 338 differences.';
  }
  function seek(event) {
    const rect = chart.getBoundingClientRect();
    inspect(Math.floor((event.clientX - rect.left) / rect.width * length));
  }
  chart.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    chart.setPointerCapture(event.pointerId);
    seek(event);
  });
  chart.addEventListener('pointermove', event => {
    if (chart.hasPointerCapture(event.pointerId)) seek(event);
  });
  for (const b of jumps) b.addEventListener('click', () => inspect(b.dataset.jump));
  slider.addEventListener('input', () => inspect(slider.valueAsNumber));
  inspect(slider.valueAsNumber);
}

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

document.querySelectorAll('.gb-difference').forEach(showComparison);
document.querySelectorAll('.gb-pad').forEach(showJoypad);
