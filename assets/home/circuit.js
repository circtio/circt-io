import { $, $$, hex, icon, viewTabs, decimal } from './ui.js';
import { add8, bits, initial, presets, sevenSegment, testVector } from './adder.js';
import { bitDiagram } from './diagrams.js';
import {
  bindScope,
  colors,
  renderTiming,
  signalValue,
  singleTrace,
  timeControls,
  timeView,
  tracePair
} from './signals.js';

export function mountCircuit(notify) {
  const host = $('#circuit');
  const state = {
    view: 'simulation',
    series: initial.slice(),
    slot: initial.length - 1,
    bit: 7,
    word: true,
    probe: 2
  };
  let draft = null;
  const currentVector = () => state.series[state.slot];
  const decimalField = k =>
    `<label class="edit-byte">${k.toUpperCase()} <input aria-label="Input ${k.toUpperCase()}, decimal" data-bus="${k}" value="${currentVector()[k]}" inputmode="numeric" maxlength="3"></label>`;
  function renderScope() {
    if (state.view === 'simulation') return;
    const panel = $('#circuit-view-' + state.view);
    const vector = currentVector(),
      stage = vector.stages[state.bit];
    const sideBySide = state.view === 'schematic',
      word = !sideBySide && state.word;
    const sign = !word && state.bit === 7;
    const scopeTitle = `<div class="number-line">${decimalField('a')}<span>+</span>${decimalField('b')}<span>=</span><strong>${vector.total}</strong></div>`;
    const pager = timeControls(
      state.slot,
      state.series.length,
      'Sample ' + vector.seq,
      state.series.length - 1,
      'Back to the latest inputs'
    );
    const toolbar = `<div class="bit-toolbar"><span>${sideBySide ? 'Bit position' : 'Signal group'}</span><div role="group" aria-label="Select adder bit">${sideBySide ? '' : `<button class="bus-group" data-stage="word" aria-pressed="${word}">Bus</button>`}${bits.map(i => `<button data-stage="${i}" aria-pressed="${!word && i === state.bit}">${i}</button>`).join('')}</div><small>${word ? '8-bit adder' : 'One-bit full adder'}</small></div>`;
    const body = sideBySide
      ? tracePair(
          bitDiagram(stage, state.probe, sign),
          'Full adder · Bit ' + state.bit + (sign ? ' and overflow' : ''),
          'Waveforms'
        )
      : '<div class="pane-title">' + icon('wave') + 'Waveforms<span>One sample for each change</span></div>' + singleTrace();
    const pins = word
      ? ['A', 'B', 'Sum', 'Carry', 'Overflow']
      : [`A[${state.bit}]`, `B[${state.bit}]`, 'Cin', `Sum[${state.bit}]`, 'Cout'];
    const widths = word ? [8, 8, 8, 1, 1] : [1, 1, 1, 1, 1];
    if (sign) {
      pins.push('Overflow');
      widths.push(1);
    }
    const rows = state.series.map(v => {
      if (word) return [v.a, v.b, v.total, v.carry, v.overflow];
      const a = v.stages[state.bit],
        values = [a.a, a.b, a.c, a.s, a.co];
      if (sign) values.push(v.overflow);
      return values;
    });
    const key = state.probe;
    const desc = word
      ? [
          'First input byte.',
          'Second input byte.',
          'The sum holds the low eight bits of the result.',
          'Carry is 1 when the unsigned sum exceeds 255.',
          'Overflow is 1 when the signed sum falls outside −128 to 127.'
        ][key]
      : [
          `Bit ${state.bit} of the first operand.`,
          `Bit ${state.bit} of the second operand.`,
          state.bit ? `Carry from bit ${state.bit - 1}.` : 'The least significant bit has a carry input of zero.',
          `${stage.a} + ${stage.b} + ${stage.c} gives a sum bit of ${stage.s} and a carry of ${stage.co}.`,
          state.bit === 7
            ? 'The final carry sets the unsigned carry flag.'
            : `The carry feeds bit ${state.bit + 1}.`,
          'Signed overflow is 1 when the carries into and out of bit 7 differ.'
        ][key];
    const foot = `<b style="color:${colors[key]}">${pins[key]} = ${signalValue(rows[state.slot][key], widths[key])}</b><span>${desc}</span>`;
    const existing = $('.instrument', panel);
    if (existing) {
      // Keep decimal fields mounted while a byte is typed. All keystrokes
      // within the same edit share one vector.
      for (const el of $$('input[data-bus]', panel)) if (el !== draft?.el) el.value = vector[el.dataset.bus];
      $('.number-line strong', panel).textContent = vector.total;
      $('.sample-control', panel).outerHTML = pager;
      $('.bit-toolbar', panel).outerHTML = toolbar;
      $('.instrument-content', panel).innerHTML = body;
      $('.instrument-foot', panel).innerHTML = foot;
    } else
      panel.innerHTML = timeView(
        scopeTitle,
        pager,
        `<div class="instrument-content">${body}</div>`,
        foot,
        toolbar
      );
    renderTiming($('.wave-host', panel), {
      rows,
      pins,
      widths,
      probe: key,
      slot: state.slot,
      vectorNumbers: state.series.map(n => n.seq)
    });
  }
  function write() {
    const row = currentVector();
    for (const k of ['a', 'b']) if ($('#bus-' + k) !== draft?.el) $('#bus-' + k).value = row[k];
    for (let b of $$('.adder-cap', host)) {
      let [k, v] = b.dataset.key,
        on = (row[k] >> v) & 1;
      b.setAttribute('aria-pressed', String(!!on));
      b.title = k.toUpperCase() + '[' + v + '] = ' + on;
    }
    for (let el of $$('.adder-lamp', host)) {
      const bit = +el.dataset.digit,
        n = (row.total >> bit) & 1;
      el.innerHTML = `<i></i>${n}`;
      el.classList.toggle('lit', !!n);
      el.setAttribute('aria-label', 'Show schematic for sum bit ' + bit + ', value ' + n);
      el.title = 'Show schematic for sum bit ' + bit;
    }
    $('#adder-total').textContent = row.total;
    $('#adder-digits').innerHTML = sevenSegment(row.total);
    $('#adder-hex').textContent = '0x' + hex(row.total);
    $('#adder-carry').classList.toggle('lit', !!row.carry);
    $('#adder-overflow').classList.toggle('lit', !!row.overflow);
    $('#adder-carry').setAttribute('aria-label', 'Carry ' + row.carry);
    $('#adder-overflow').setAttribute('aria-label', 'Signed overflow ' + row.overflow);
    $$('.adder-presets button', host).forEach((b, i) =>
      b.setAttribute('aria-pressed', String(row.a === presets[i][0] && row.b === presets[i][1]))
    );
    const signed = n => (n >= 128 ? n - 256 : n);
    const a = signed(row.a),
      b = signed(row.b);
    const unsigned =
      `${row.a} + ${row.b} = ${row.a + row.b}. ` +
      (row.carry
        ? `The low eight bits hold ${row.total}. Carry is 1.`
        : 'The unsigned result fits in eight bits.');
    const sign = row.overflow
      ? ` The signed sum (${a + b}) falls outside the range −128 to 127.`
      : row.a >= 128 || row.b >= 128
        ? ` In signed arithmetic, ${a} ${b < 0 ? '−' : '+'} ${Math.abs(b)} = ${signed(row.total)}.`
        : '';
    $('#adder-explain').textContent = unsigned + sign;
    renderScope();
  }
  function move(i) {
    state.slot = Math.max(0, Math.min(state.series.length - 1, i));
    write();
  }
  function push(a, b) {
    const last = state.series.at(-1);
    if (last.a !== a || last.b !== b) {
      state.series.push({ ...add8(a, b), seq: last.seq + 1 });
      state.series.shift();
    }
    move(state.series.length - 1);
  }
  function setGroup(word, bit) {
    if (word !== state.word) {
      if (word) state.probe = [0, 1, 2, 2, 3, 4][state.probe];
      else {
        // Both flags belong to the most significant stage. Selecting a
        // lower stage explicitly leaves that flag and focuses its carry.
        state.probe = [0, 1, 3, 4, 5][state.probe];
      }
    }
    state.word = word;
    if (!word) {
      state.bit = bit;
      if (state.probe === 5 && state.bit !== 7) state.probe = 4;
    }
  }
  const change = viewTabs(host, state, view => {
    if (view === 'schematic') setGroup(false, state.word && state.probe >= 3 ? 7 : state.bit);
    write();
  });
  bindScope(host, state, renderScope, move);
  change('simulation');
  const note = $('#adder-answer');
  $('#adder-test').onclick = () => {
    const btn = $('#adder-test');
    btn.disabled = true;
    let visited = 0,
      passed = 0;
    const tick = () => {
      const next = Math.min(65536, visited + 2048);
      for (; visited < next; visited++) {
        if (testVector(visited >> 8, visited & 255)) passed++;
      }
      const done = visited === 65536;
      const message = done ? decimal(passed) + ' / 65,536 passed' : 'Checking ' + decimal(visited) + ' / 65,536';
      note.textContent = message;
      btn.innerHTML = done
        ? passed === visited
          ? icon('check') + ' Tests passed'
          : icon('close') + ' Tests failed'
        : icon('wave') + ' Testing';
      if (done) {
        btn.disabled = false;
        note.title = 'Checked every sum bit and carry, and the signed overflow flag.';
      } else requestAnimationFrame(tick);
    };
    tick();
  };
  $('#adder-source').onclick = () => {
    const slice = state.view !== 'simulation' && !state.word;
    const name = slice ? 'full_adder' : 'ripple_carry_adder';
    for (const panel of $$('[data-source]', host)) panel.hidden = panel.dataset.source !== name;
    $('#source-title').textContent = slice ? 'One-bit full adder' : 'Eight-bit adder';
    $('#source').showModal();
  };
  host.addEventListener('click', e => {
    const target = e.target.closest('button');
    if (!target) return;
    const attributes = target.dataset,
      vector = currentVector();
    if (attributes.key) {
      const [name, bit] = attributes.key;
      push(name === 'a' ? vector.a ^ (1 << bit) : vector.a, name === 'b' ? vector.b ^ (1 << bit) : vector.b);
    }
    if (attributes.digit != null) {
      setGroup(false, +attributes.digit);
      state.probe = 3;
      change('schematic', true);
      if ($('.tab-row', host).getBoundingClientRect().top < 45)
        $('.tab-row', host).scrollIntoView({ block: 'start' });
    }
    if (attributes.stage != null) {
      setGroup(attributes.stage === 'word', +attributes.stage);
      renderScope();
      if (!e.detail)
        $('.demo-panel:not([hidden]) [data-stage="' + attributes.stage + '"]', host)?.focus({
          preventScroll: true
        });
    }
    if (attributes.template != null) push(...presets[+attributes.template].slice(0, 2));
    if (target.id === 'adder-reset') {
      state.series = initial.slice();
      state.slot = initial.length - 1;
      state.bit = 7;
      state.word = true;
      state.probe = 2;
      write();
    }
  });
  host.addEventListener('focusin', e => {
    const el = e.target;
    if (!el.matches('input[data-bus]')) return;
    draft = { el, slot: state.slot, saved: state.series.slice() };
    el.select();
  });
  function previewEdit(cancel = false) {
    if (!draft) return;
    const el = draft.el,
      val = el.value.trim(),
      key = el.dataset.bus;
    const valid = /^\d+$/.test(val) && +val <= 255;
    state.series = draft.saved.slice();
    state.slot = draft.slot;
    const vector = currentVector();
    if (!cancel && valid && vector[key] !== Number(val))
      push(key === 'a' ? +val : vector.a, key === 'b' ? +val : vector.b);
    else write();
  }
  host.addEventListener('input', e => {
    if (e.target === draft?.el) previewEdit();
  });
  host.addEventListener('keydown', e => {
    if (e.target !== draft?.el) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      e.target.blur();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      previewEdit(true);
      e.target.value = currentVector()[e.target.dataset.bus];
      e.target.blur();
    }
  });
  host.addEventListener('focusout', e => {
    if (e.target !== draft?.el) return;
    const el = e.target,
      val = el.value.trim();
    if (!/^\d+$/.test(val) || +val > 255) notify('Enter a byte from 0 to 255.');
    el.value = currentVector()[el.dataset.bus];
    draft = null;
  });
}
