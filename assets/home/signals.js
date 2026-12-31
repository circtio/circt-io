import { $, hex, icon, decimal } from './ui.js';

// Both instruments use the same cursor controls. A circuit sample is an input
// vector. A system sample is one clock in a window around a recorded bus event.
export const colors = ['#91baff', '#61dcc0', '#ffc47d', '#d6a2ff', '#94dcff', '#f7a2bb', '#c2e991', '#e7ccab'];
export const signedOffset = n => (n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0');
export function signalValue(value, width) {
  if (width === 1) return String(value);
  return '0x' + hex(value >>> 0, Math.ceil(width / 4));
}
export function renderTiming(
  root,
  { rows, pins, widths, probe, slot, origin, vectorNumbers, unit = 'clock', indices }
) {
  const width = root.clientWidth || 630;
  const isBus = widths.some(n => n === 32),
    slim = width < 540;
  // Use the final CSS column and type sizes when fitting hex words to a bus.
  const css = 'trace-grid' + (slim ? ' slim' : '') + (isBus ? ' wide-bus' : '');
  root.innerHTML = `<div class="${css}"><div class="wave-heading"><div></div><span></span></div></div>`;
  const head = $('.wave-heading', root),
    room = width - head.firstElementChild.offsetWidth;
  const digit = parseFloat(getComputedStyle(head).fontSize) * 0.61;
  const minimum = Math.max(38, digit * (isBus ? 6 : vectorNumbers ? 3 : 4) + 14);
  const count = Math.min(rows.length, [11, 9, 7, 5, 3].find(n => n * minimum <= room) || 3);
  const first = Math.min(Math.max(slot - Math.floor(count / 2), 0), rows.length - count);
  const windowRows = rows.slice(first, first + count);
  const focus = slot - first,
    cell = room / count;
  const clockName = unit === 'dot' ? 'Dot' : 'Clock';
  const label = i => (vectorNumbers ? 'Sample ' + vectorNumbers[i] : clockName + ' ' + decimal(origin + i));
  const longClocks = !vectorNumbers && String(origin + rows.length).length * digit > cell - 19;
  const center = Math.floor(rows.length / 2);
  const title = vectorNumbers
    ? 'Sample'
    : longClocks
      ? clockName + ' counted from the recorded moment at ' + decimal(origin + center)
      : clockName;
  const colTitles = windowRows
    .map((_, i) => {
      const at = i + first;
      const text = vectorNumbers
        ? vectorNumbers[at]
        : longClocks
          ? at === center
            ? 't'
            : 't' + signedOffset(at - center)
          : origin + at;
      return `<span aria-label="${label(at)}" class="time-label ${focus === i ? 'current' : ''}">${text}</span>`;
    })
    .join('');
  const fields = pins
    .map((name, k) => {
      const index = indices ? indices[k] : k,
        color = colors[index],
        values = windowRows.map(v => v[k]),
        active = k === probe;
      let path = '',
        boxes = '';
      if (widths[k] === 1) {
        path = values.map((v, j) => `${j ? 'L' : 'M'}${j * 100} ${v ? 22 : 78}h100`).join('');
      } else {
        for (let i = 0; i < count; ) {
          let j = i + 1;
          while (j < count && values[j] === values[i]) j++;
          const span = (j - i) * 100,
            skew = Math.min(10, 540 / Math.max(38, cell));
          path += `M${i * 100} 50l${skew} -29h${span - 2 * skew}l${skew} 29 -${skew} 29h-${span - 2 * skew}Z`;
          const full = hex(values[i] >>> 0, Math.ceil(widths[k] / 4)),
            limit = Math.floor(((j - i) * cell - 12) / digit);
          const word = full.length <= limit ? full : '…' + full.slice(-Math.max(1, limit - 1));
          boxes += `<span class="bus-value" style="left:${(100 * (i + j)) / 2 / count}%">${word}</span>`;
          i = j;
        }
      }
      const val = signalValue(rows[slot][k], widths[k]);
      return `<div class="wave-row" style="--trace:${color}" data-active="${active}"><button class="pin-name" data-pick="${index}" aria-pressed="${active}" aria-label="Probe ${name}, ${val}"><span>${name}</span><b>${val}</b></button><div class="wave-path" aria-hidden="true"><svg viewBox="0 0 ${count * 100} 100" preserveAspectRatio="none"><path vector-effect="non-scaling-stroke" d="${path}"/></svg>${boxes}</div></div>`;
    })
    .join('');
  const selectors = windowRows
    .map((row, i) => {
      const at = first + i,
        txt = label(at),
        detail = pins.map((n, k) => n + ' ' + signalValue(row[k], widths[k])).join(', ');
      return `<button data-col="${at}" tabindex="${at === slot ? 0 : -1}" title="${txt} · ${detail}" aria-label="${txt}" aria-pressed="${at === slot}" style="--col:${i}"></button>`;
    })
    .join('');
  root.innerHTML = `<div class="${css}" style="--count:${count};--focus:${focus};--pins:${pins.length}" data-pins="${pins.length}" role="group" aria-label="${label(slot)} waveforms">
 <div class="wave-heading"><div><span>Signal</span><span>Value</span></div><div class="time-head" aria-label="${title}">${colTitles}</div></div>
 <div class="wave-col-bg"></div>${fields}<div class="wave-columns">${selectors}</div></div>`;
}
export function timeControls(slot, total, label, center, centerName) {
  const name = 'sample';
  return `<div class="sample-control" role="group" aria-label="Select ${name}"><button data-shift="-1" aria-label="Previous ${name}" title="Previous ${name}" ${slot === 0 ? 'disabled' : ''}>${icon('prev')}</button><button class="origin" data-col="${center}" aria-label="${centerName}" title="${centerName}">${label} ${icon('reset')}</button><button data-shift="1" aria-label="Next ${name}" title="Next ${name}" ${slot === total - 1 ? 'disabled' : ''}>${icon('next')}</button></div>`;
}
export function bindScope(host, state, redraw, move, resize = redraw) {
  function act(e) {
    const item = e.target.closest('[data-pick],[data-col],[data-shift]');
    if (!item) return;
    const part = item.closest('.instrument-foot')
      ? '.instrument-foot'
      : item.closest('.pin-strip')
        ? '.pin-strip'
        : item.closest('.probe-art')
          ? '.probe-art'
          : item.closest('.sample-control')
            ? '.sample-control'
            : '.wave-host';
    const attr = ['data-pick', 'data-col', 'data-shift'].find(a => item.hasAttribute(a));
    const raw = item.getAttribute(attr);
    if (attr === 'data-pick') {
      state.probe = +raw;
      redraw();
    } else move(attr === 'data-shift' ? state.slot + Number(raw) : +raw);
    if (e.detail === 0) {
      const filter = part + ' [' + attr + '="' + raw + '"]';
      const area = $('.demo-panel:not([hidden])', host);
      let next = $(filter, area);
      if (next?.disabled) next = $('.origin', area);
      next?.focus({ preventScroll: true });
    }
  }
  host.addEventListener('click', act);
  host.addEventListener('keydown', e => {
    const key = e.key,
      btn = e.target.closest('.wave-columns button');
    if (!btn || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return;
    e.preventDefault();
    const offset = key === 'ArrowLeft' ? -1 : 1;
    move(key === 'Home' ? 0 : key === 'End' ? Infinity : +btn.dataset.col + offset);
    $('.demo-panel:not([hidden]) .wave-columns [aria-pressed=true]', host)?.focus({ preventScroll: true });
  });
  host.addEventListener('keydown', e => {
    if (['Enter', ' '].includes(e.key) && e.target.closest('svg [role=button]')) {
      e.preventDefault();
      e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  });
  const observer = new ResizeObserver(() => {
    if (!host.isConnected) return;
    if (lastWidth !== host.clientWidth) {
      lastWidth = host.clientWidth;
      resize();
    }
  });
  let lastWidth = host.clientWidth;
  observer.observe(host);
}
export function timeView(title, controls, body, readout, extra = '') {
  return `<div class="instrument"><div class="instrument-bar"><div class="signal-title">${title}</div>${controls}</div>${extra}${body}<div class="instrument-foot">${readout}</div></div>`;
}
export function tracePair(schematic, leftLabel, rightLabel) {
  return `<div class="trace-pair"><div class="schematic-pane"><div class="pane-title">${icon('circuit')}${leftLabel}</div><div class="probe-art">${schematic}</div></div><div class="timing-pane"><div class="pane-title">${icon('wave')}${rightLabel}</div><div class="wave-host"></div></div></div>`;
}
export function singleTrace() {
  return '<div class="wave-host full-width"></div>';
}
