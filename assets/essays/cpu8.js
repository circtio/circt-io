import { cpu8, valueAt } from './recordings.js';

const { pc, read, write, address, state, recordings } = cpu8;
const names = { 0: 'RESET', 1: 'FETCH', 2: 'DECODE', 3: 'FETCH_OP1', 5: 'READ_MEM',
  6: 'EXECUTE', 7: 'WRITE_MEM', 255: 'HALT' };

const width = 100 / state.length;
const percent = x => (x * width) + '%';
const hex = n => n.toString(16).toUpperCase().padStart(2, '0');

function draw(svg, tag, attributes, label) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
  if (label !== undefined) el.textContent = label;
  svg.append(el);
  return el;
}

function plot(chart, { acc, temp, result, zero }) {
  chart.replaceChildren();
  for (let tick = 0; tick < state.length; tick++) {
    draw(chart, 'line', { x1: percent(tick), x2: percent(tick), y1: 28, y2: 240, class: 'gridline' });
    if (tick % 3 === 0) {
      draw(chart, 'text', { x: percent(tick + 0.5), y: 16, class: 'tick' }, tick);
    }
  }
  [pc, acc, temp, result, read, write, zero].forEach((changes, row) => {
    const y = 45 + 30 * row;
    changes.forEach(([start, value], i) => {
      const end = changes[i + 1]?.[0] ?? state.length;
      if (row < 4) {
        draw(chart, 'rect', { x: percent(start), y: y - 12, width: percent(end - start),
          height: 24, rx: 4, class: value ? 'byte set' : 'byte' });
        draw(chart, 'text', { x: percent((start + end) / 2), y: y + 1 }, hex(value));
      } else {
        const on = value === 1;
        if (on) {
          draw(chart, 'rect', { x: percent(start), y: y - 8, width: percent(end - start),
            height: 16, class: 'pulse' });
        }
        const level = on ? y - 8 : y + 8;
        draw(chart, 'line', { x1: percent(start), x2: percent(end), y1: level, y2: level, class: 'wave' });
        if (i > 0) {
          draw(chart, 'line', { x1: percent(start), x2: percent(start), y1: y - 8, y2: y + 8, class: 'wave' });
        }
      }
    });
  });
  const cursor = draw(chart, 'rect', { width: percent(1), height: 238, y: 1, rx: 4, class: 'cursor' });
  // Keep the labels above the selection line, even at a bus transition.
  chart.querySelectorAll('text').forEach(label => chart.append(label));
  return cursor;
}

function attach(figure) {
  const chart = figure.querySelector('.cpu8-chart');
  const slider = figure.querySelector('input');
  const buttons = figure.querySelectorAll('[data-run]');
  let run, cursor;

  function inspect(tick) {
    slider.value = tick;
    const t = slider.valueAsNumber;
    const a = valueAt(run.acc, t);
    const sum = valueAt(run.result, 21);
    const lhs = valueAt(run.temp, 21);
    const message = [
      'Reset has set the program counter to $20. Both scratch bytes are clear.',
      'The first instruction fetch asks for the byte at $20.',
      'The decoder sees $A0. LDI needs a second byte.',
      'The memory address is one ahead of the PC. This read supplies the first number.',
      'The immediate byte is waiting in the operand register. ACC still holds zero.',
      'ACC now holds ' + lhs + '. The next instruction fetch has already begun.',
      'The decoder sees $2E. The low four bits give the store address.',
      'Write is high. The CPU drives $' + hex(a) + ' onto the bus for address $0E.',
      'Memory now holds the first number. The CPU can reuse ACC.',
      'A second LDI asks the controller to fetch another immediate byte.',
      'The CPU reads the second number from $24, one byte past the opcode.',
      'The operand register holds 3. The old number is still in ACC.',
      'ACC changes to 3. The CPU begins fetching ADD at $25.',
      'The decoder sees $3E. It needs the number stored at $0E.',
      'The PC has moved ahead to $26. The address selector gives the bus to ADD, which asks for the byte at $0E.',
      'The data register has captured ' + lhs + '. The arithmetic unit now has both inputs, while ACC still holds 3.',
      sum === 0 ? 'ACC takes the low eight bits of 256. Z rises because those bits are all zero.'
        : 'ACC takes the sum, 8. The destination byte in memory is still zero.',
      'The decoder sees $2F. Its low four bits select the destination, $0F.',
      'The CPU drives $' + hex(a) + ' onto the data bus and raises Write for address $0F.',
      sum === 0 ? 'The store has written zero over zero. Only the write pulse reveals the transaction.'
        : 'The sum is in memory. The last instruction fetch reads $F0.',
      'The decoder recognizes HLT. The program counter stays at $27.',
      'The controller remains in HALT. Both memory enables are off.'
    ][t];
    const bus = valueAt(read, t) ? 'Read $' + hex(address[t])
      : valueAt(write, t) ? 'Write $' + hex(address[t]) : 'Bus idle';
    cursor.setAttribute('x', percent(t));
    figure.querySelector('[data-clock]').textContent = 'Clock ' + t;
    figure.querySelector('[data-state]').textContent = names[state[t]];
    figure.querySelector('[data-bus]').textContent = bus;
    figure.querySelector('[data-event]').textContent = message;
    figure.querySelector('[data-registers]').textContent =
      'PC $' + hex(valueAt(pc, t)) + ' · ACC $' + hex(a) + ' · [$0E] $' + hex(valueAt(run.temp, t))
      + ' · [$0F] $' + hex(valueAt(run.result, t)) + ' · Z ' + valueAt(run.zero, t);
    for (const button of figure.querySelectorAll('[data-delta]')) {
      button.disabled = t + Number(button.dataset.delta) < 0 || t + Number(button.dataset.delta) >= state.length;
    }
  }

  function selectRun(button) {
    for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
    run = recordings[button.dataset.run];
    cursor = plot(chart, run);
    inspect(slider.valueAsNumber);
  }

  function seek(event) {
    const rect = chart.getBoundingClientRect();
    inspect(Math.floor((event.clientX - rect.left) / rect.width * state.length));
  }

  for (const b of buttons) b.addEventListener('click', () => selectRun(b));
  for (const b of figure.querySelectorAll('[data-delta]')) {
    b.addEventListener('click', () => inspect(slider.valueAsNumber + Number(b.dataset.delta)));
  }
  slider.addEventListener('input', () => inspect(slider.valueAsNumber));
  chart.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    chart.setPointerCapture(event.pointerId);
    seek(event);
  });
  chart.addEventListener('pointermove', event => {
    if (chart.hasPointerCapture(event.pointerId)) seek(event);
  });
  selectRun(buttons[0]);
}

document.querySelectorAll('.cpu8-trace').forEach(attach);
