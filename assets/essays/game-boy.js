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

document.querySelectorAll('.gb-difference').forEach(showComparison);
