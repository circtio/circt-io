const machine = document.getElementById('machine');
const names = { 0: 'RESET', 1: 'FETCH', 2: 'DECODE', 3: 'FETCH_OP1', 5: 'READ_MEM',
  6: 'EXECUTE', 7: 'WRITE_MEM', 255: 'HALT' };
const hex = n => n.toString(16).toUpperCase().padStart(2, '0');

function describe({ pins: p }, previous) {
  if (p.halted) return 'HLT stopped the processor. The memory bus is idle.';
  if (p.mem_write_en) {
    return 'RAM will latch $' + hex(p.mem_data_out) + ' at $' + hex(p.mem_addr) + ' on the next edge.';
  }
  if (previous?.mem_write_en) {
    const addr = previous.mem_addr;
    const pin = addr === 0x0e ? 'temp' : 'result';
    return 'RAM at $' + hex(addr) + (p[pin] === previous[pin] ? ' stayed at $' : ' changed to $') +
      hex(p[pin]) + ' after the write. The processor is fetching the next instruction.';
  }
  switch (p.state_out) {
    case 0: return 'Reset loaded the entry address into the program counter.';
    case 1: return 'The program counter drives the address bus for the next instruction fetch.';
    case 2: return 'The decoder selects the operation for opcode $' + hex(p.decoder__instruction) + '.';
    case 3: return 'The fetch at PC + 1 reads the immediate operand.';
    case 5: return 'The operand address drives the memory bus while the PC points to the next instruction.';
    case 6: return previous?.state_out === 5
      ? 'The memory register captured $' + hex(p.mem_data_latched) + '. The ALU drives $' +
        hex(p.alu__result) + ' to ACC for the next edge.'
      : 'The operand register holds the immediate byte. The next edge loads it into ACC.';
    default: return '';
  }
}

function draw(svg, tag, attributes, label) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
  if (label !== undefined) el.textContent = label;
  svg.append(el);
}

// A seek replays the circuit up to the selected edge. Keep later columns
// empty rather than extrapolating the last sample into unmeasured clocks.
function plot(chart, signals, rows, count) {
  chart.replaceChildren();
  const percent = n => 100 * n / count + '%';
  const height = chart.height.baseVal.value;
  const cell = chart.clientWidth / count;
  const font = parseFloat(getComputedStyle(chart).fontSize);
  for (let tick = 0; tick < count; tick++) {
    draw(chart, 'line', { x1: percent(tick), x2: percent(tick), y1: 28, y2: height, class: 'gridline' });
    if (tick % 3 === 0) draw(chart, 'text', { x: percent(tick + 0.5), y: 16, class: 'tick' }, tick);
  }
  if (!rows.length) return;
  signals.forEach(({ dataset }, row) => {
    const y = 45 + 30 * row;
    for (let i = 0; i < rows.length;) {
      const start = rows[i].ticks;
      const value = rows[i].pins[dataset.signal];
      let end = start;
      while (rows[i]?.ticks === end && rows[i].pins[dataset.signal] === value) {
        end++;
        i++;
      }
      if (value === undefined) continue;
      const x = percent(start), width = percent(end - start);
      if (dataset.bit === undefined) {
        draw(chart, 'rect', { x, y: y - 12, width, height: 24, rx: 4, class: value ? 'byte set' : 'byte' });
        if (cell * (end - start) > font * 1.5) {
          draw(chart, 'text', { x: percent((start + end) / 2), y: y + 1 }, hex(value));
        }
      } else {
        if (value) draw(chart, 'rect', { x, y: y - 8, width, height: 16, class: 'pulse' });
        const level = value ? y - 8 : y + 8;
        draw(chart, 'line', { x1: x, x2: percent(end), y1: level, y2: level, class: 'wave' });
        if (start > 0) draw(chart, 'line', { x1: x, x2: x, y1: y - 8, y2: y + 8, class: 'wave' });
      }
    }
  });
  draw(chart, 'rect', { x: percent(rows.at(-1).ticks), width: percent(1), height: height - 2, y: 1, rx: 4, class: 'cursor' });
  chart.querySelectorAll('text').forEach(label => chart.append(label));
}

async function attach(figure) {
  const chart = figure.querySelector('.cpu8-chart');
  const slider = figure.querySelector('input');
  const buttons = figure.querySelectorAll('[data-run]');
  const signals = figure.querySelectorAll('[data-signal]');
  const count = Number(slider.max) + 1;
  let rows = [], requested;
  const redraw = () => plot(chart, signals, rows, count);

  function inspect({ detail }) {
    rows = detail.rows;
    const sample = rows.at(-1);
    if (!sample) return;
    const { ticks, pins: p } = sample;
    // While dragging, older worker replies must not move the user's thumb.
    if (ticks === requested) requested = undefined;
    if (requested === undefined) slider.value = ticks;
    redraw();
    const bus = p.mem_read_en ? 'Read $' + hex(p.mem_addr)
      : p.mem_write_en ? 'Write $' + hex(p.mem_addr) : 'Bus idle';
    figure.querySelector('[data-clock]').textContent = 'Clock ' + ticks;
    figure.querySelector('[data-state]').textContent = names[p.state_out];
    figure.querySelector('[data-bus]').textContent = bus;
    figure.querySelector('[data-event]').textContent = describe(sample, rows.at(-2)?.pins);
    figure.querySelector('[data-registers]').textContent =
      'PC $' + hex(p.pc_out) + ' · ACC $' + hex(p.acc_out) + ' · [$0E] $' + hex(p.temp) +
      ' · [$0F] $' + hex(p.result) + ' · Z ' + p.zero + ' · Addr $' + hex(p.mem_addr) + ' · D out $' + hex(p.mem_data_out);
    for (const b of buttons) {
      b.setAttribute('aria-pressed', String(p.lhs === Number(b.dataset.run) && p.rhs === 3));
    }
    for (const b of figure.querySelectorAll('[data-delta]')) {
      const target = ticks + Number(b.dataset.delta);
      b.disabled = target < 0 || target >= count;
    }
  }

  function seek(tick) {
    slider.value = tick;
    requested = slider.valueAsNumber;
    machine.control('seek', requested);
  }

  function pick(event) {
    const rect = chart.getBoundingClientRect();
    const tick = Math.floor((event.clientX - rect.left) / rect.width * count);
    if (tick !== slider.valueAsNumber) seek(tick);
  }

  await customElements.whenDefined('circt-widget');
  machine.addEventListener('trace', inspect);
  machine.requestTrace();
  for (const b of buttons) {
    b.addEventListener('click', () => {
      machine.control('lhs', Number(b.dataset.run));
      machine.control('rhs', 3);
      seek(14);
    });
  }
  figure.querySelector('[data-end]').addEventListener('click', () => seek(count - 1));
  for (const b of figure.querySelectorAll('[data-delta]')) {
    b.addEventListener('click', () => seek(slider.valueAsNumber + Number(b.dataset.delta)));
  }
  slider.addEventListener('input', () => seek(slider.valueAsNumber));
  chart.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    chart.setPointerCapture(event.pointerId);
    pick(event);
  });
  chart.addEventListener('pointermove', event => {
    if (chart.hasPointerCapture(event.pointerId)) pick(event);
  });
  new ResizeObserver(redraw).observe(chart);
}

document.querySelectorAll('.cpu8-trace').forEach(attach);
