import { $, decimal, icon, tabList, viewTabs } from './ui.js';
import { machines, loadRecording, simulator } from './recordings.js';
import { colors, bindScope, renderTiming, signalValue, signedOffset, singleTrace, tracePair } from './signals.js';
import { systemDiagram, watchStrip } from './diagrams.js';
import { displayPane, pane } from './output.js';

// Keep the event, sample and watched signal independently for each system.
class Selection {
  constructor(board, record) {
    this.board = board;
    this.record = record;
    this.loc = this.start = board.start ?? record.start;
    this.slot = this.middle;
    this.probe = 2;
    this.overview = board.key === 'cpu';
  }
  get event() {
    return this.record.events[this.loc];
  }
  get middle() {
    return Math.floor(this.event.rows.length / 2);
  }
  get tick() {
    return this.event.tick + this.slot - this.middle;
  }
  get row() {
    return this.event.rows[this.slot];
  }
  get cue() {
    return this.record.cues.findLast(([i]) => i <= this.loc) ?? this.record.cues[0];
  }
  value(i) {
    return signalValue(this.row[i], this.board.widths[i]);
  }
}

const showTime = (tick, unit) => (unit === 'dot' ? 'Dot ' : 'Clock ') + decimal(tick);
function probeNote(selection) {
  const source = selection.record,
    machine = selection.board;
  return `<div class="instrument-foot"><b style="color:${colors[selection.probe]}">${source.pins[selection.probe]} = ${selection.value(selection.probe)}</b><span>${machine.tips[selection.probe]}</span><button class="return-event" data-col="${selection.middle}" title="Return to the center of the recorded window">${showTime(selection.event.tick, machine.unit)} ${icon('reset')}</button></div>`;
}
function sampleWindow(selection, root) {
  const machine = selection.board,
    event = selection.event,
    recording = selection.record;
  const short = root.classList.contains('simulation-panel');
  const indices = short
    ? [0, 1, 2, 3, ...(selection.probe >= 4 ? [selection.probe] : [])]
    : recording.pins.map((_, i) => i);
  const rows = event.rows.map(row => indices.map(k => row[k])),
    pins = indices.map(i => recording.pins[i]),
    widths = indices.map(k => machine.widths[k]);
  renderTiming($('.wave-host', root), {
    rows,
    pins,
    widths,
    probe: indices.indexOf(selection.probe),
    slot: selection.slot,
    origin: event.tick - selection.middle,
    unit: machine.unit,
    indices
  });
}
function csvExport(selection) {
  const machine = selection.board,
    e = selection.event;
  const lines = [
    machine.unit + ',' + selection.record.pins.join(','),
    ...e.rows.map((r, k) => [e.tick - selection.middle + k, ...r].join(','))
  ];
  const url = URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = machine.id + '-' + machine.task.toLowerCase().replaceAll(' ', '-') + '-' + selection.tick + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function mountSystems() {
  const host = $('#system'),
    lab = $('#system-console');
  const seek = $('#event-position'),
    checkpoint = $('#checkpoint'),
    play = $('#play-recording');
  const prev = $('[data-act=prev]', lab),
    next = $('[data-act=next]', lab),
    reset = $('[data-act=reset]', lab);
  const picker = $('.board-tabs', host),
    fullLink = $('.open-lab', host),
    book = $('.read-system', host);
  const loading = $('.loading', lab),
    controlsRow = $('.lab-controls', lab),
    transport = $('.lab-transport', lab);
  const cache = new Map();
  const ui = { view: 'simulation' };
  let board = machines[0],
    selection,
    playing = false,
    continuing = false,
    timer,
    lastEvent,
    request = 0;
  const inWindow = () => ui.view !== 'simulation';
  const position = () => (inWindow() ? selection.slot : selection.loc);
  const maximum = () => (inWindow() ? selection.event.rows.length - 1 : selection.record.events.length - 1);
  const playFromSelection = () =>
    !inWindow() && (selection.board.key === 'mos6502' || selection.board.key === 'gameboy');
  const stepName = () => (inWindow() ? selection.board.unit : selection.board.step);
  const panel = () => $('#system-view-' + ui.view, lab);
  const pause = (resume = false) => {
    playing = false;
    continuing = resume;
    cancelAnimationFrame(timer);
  };
  function controls() {
    const machine = selection.board,
      unit = stepName();
    const caption = playing
      ? 'Pause'
      : continuing
        ? 'Resume'
        : playFromSelection() && position() < maximum()
          ? 'Play'
          : 'Replay';
    if (play.dataset.caption !== caption) {
      play.innerHTML = icon(playing ? 'pause' : 'run') + ' ' + caption;
      play.dataset.caption = caption;
    }
    play.title = playing
      ? 'Pause playback'
      : continuing
        ? 'Resume playback'
        : inWindow()
          ? 'Replay the captured signal window'
          : caption === 'Play'
            ? 'Play from the selected capture'
            : 'Replay the recorded output';
    prev.title = 'Previous ' + unit;
    next.title = 'Next ' + unit;
    reset.title = inWindow() ? 'Return to the recorded event' : 'Reset capture';
    for (const button of [prev, next, reset]) button.setAttribute('aria-label', button.title);
    $('span', next).innerHTML = 'Step<span class="step-unit"> ' + unit + '</span>';
    prev.disabled = position() === 0;
    next.disabled = position() === maximum();
    const status = $('.lab-status', host);
    status.textContent = playing ? 'Playing' : 'Paused';
    status.classList.toggle('active', playing);
    $('.lab-clock', host).textContent = showTime(selection.tick, machine.unit);
    seek.max = selection.record.events.length - 1;
    seek.value = selection.loc;
    seek.style.setProperty('--pos', (100 * selection.loc) / (selection.record.events.length - 1) + '%');
    const range =
      machine.range +
      ' ' +
      decimal(selection.event.offset ?? (machine.key === 'gameboy' ? selection.event.frame : selection.loc + 1));
    seek.setAttribute('aria-valuetext', range);
    $('.range-label', host).textContent = range;
    checkpoint.value = selection.cue[0];
    const delta = selection.slot - selection.middle;
    $('#capture-note', host).textContent = inWindow()
      ? selection.event.rows.length + ' ' + machine.unit + 's  ·  t' + (delta ? signedOffset(delta) : '')
      : 'Recorded output';
  }
  function render() {
    if (!selection) return;
    const content = panel();
    const wasActive = document.activeElement;
    const previousConsole = $('.boot-text', content);
    const isReading =
      previousConsole &&
      previousConsole.scrollTop + previousConsole.clientHeight < previousConsole.scrollHeight - 4 &&
      lastEvent === selection.loc;
    const oldTop = previousConsole?.scrollTop;
    if (ui.view === 'simulation') content.innerHTML = displayPane(selection, playing);
    else if (ui.view === 'waveforms')
      content.innerHTML =
        pane('wave', 'Waveforms', board.name + ' · ' + selection.record.pins.length + ' signals') +
        singleTrace() +
        probeNote(selection);
    else
      content.innerHTML =
        tracePair(systemDiagram(selection), 'Schematic', 'Waveforms') +
        watchStrip(selection) +
        probeNote(selection);
    sampleWindow(selection, content);
    const consoleBox = $('.boot-text', content);
    if (consoleBox) {
      consoleBox.scrollTop = isReading ? oldTop : consoleBox.scrollHeight;
      if (wasActive === previousConsole) consoleBox.focus({ preventScroll: true });
    }
    lastEvent = selection.loc;
    controls();
  }
  function changePosition(pos, clock = false, overview = false) {
    pause();
    if (clock) selection.slot = Math.max(0, Math.min(selection.event.rows.length - 1, pos));
    else {
      selection.loc = Math.max(0, Math.min(selection.record.events.length - 1, pos));
      selection.slot = selection.middle;
      selection.overview = selection.board.key === 'cpu' && overview;
    }
    render();
  }
  function playback() {
    if (playing) {
      pause(true);
      render();
      return;
    }
    const end = maximum(),
      origin = (continuing || playFromSelection()) && position() < end ? position() : 0;
    const rate = inWindow() ? 5 : selection.board.rate;
    const begin = performance.now();
    playing = true;
    if (!inWindow()) selection.overview = false;
    continuing = false;
    let prev = -1;
    function tick(t) {
      if (!playing || !host.isConnected) return;
      const i = Math.min(end, origin + Math.floor((Math.max(0, t - begin) * rate) / 1000));
      if (prev !== i) {
        prev = i;
        if (inWindow()) selection.slot = i;
        else {
          selection.loc = i;
          selection.slot = selection.middle;
        }
        if (i === end) pause();
        render();
      }
      if (playing) timer = requestAnimationFrame(tick);
    }
    tick(begin);
  }

  function setView() {
    pause();
    fullLink.href = simulator(board, ui.view);
    render();
  }
  const change = viewTabs(host, ui, setView);
  const selectTab = tabList(picker, (tab, position) => choose(tab.dataset.machine, position));
  async function choose(id, position) {
    pause();
    const serial = ++request;
    board = machines.find(item => item.id === id);
    host.dataset.machine = id;
    lab.setAttribute('aria-labelledby', 'board-' + id);
    fullLink.href = simulator(board, ui.view);
    fullLink.title = 'Start ' + board.name + ' in the full simulator';
    book.href = '/books/' + (board.book ?? board.id) + '/';
    book.innerHTML = icon('book') + 'Read the ' + board.name + ' book ' + icon('right');
    $('#capture-kind', host).textContent = board.name + '  /  ' + board.task;
    lastEvent = null;
    if (!cache.has(id)) {
      selection = null;
      controlsRow.inert = transport.inert = true;
      $('#capture-note', host).textContent = 'Recorded output';
      panel().replaceChildren();
      loading.hidden = false;
      loading.textContent = 'Loading ' + board.name + ' signals…';
      try {
        const data = await loadRecording(id);
        // A slow first request must not overwrite a more recent selection.
        if (serial !== request) return;
        cache.set(id, new Selection(board, data));
      } catch {
        if (serial === request)
          loading.innerHTML = 'Could not load this recording. <button data-act="retry">Retry</button>';
        return;
      }
    }
    loading.hidden = true;
    controlsRow.inert = transport.inert = false;
    selection = cache.get(id);
    if (position !== undefined) {
      selection.loc = position;
      selection.slot = selection.middle;
      selection.probe = 2;
    }
    checkpoint.innerHTML = selection.record.cues.map(([k, t]) => `<option value="${k}">${t}</option>`).join('');
    render();
  }

  // The waveform and schematic share the active system's cursor and probe.
  bindScope(
    host,
    {
      get slot() {
        return selection.slot;
      },
      set probe(value) {
        selection.probe = value;
      }
    },
    () => {
      pause();
      render();
    },
    k => changePosition(k, true),
    () => {
      if (selection) sampleWindow(selection, panel());
    }
  );
  const observer = new IntersectionObserver(
    entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        if (!request) choose(board.id);
      }
    },
    { rootMargin: '480px' }
  );
  observer.observe(host);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) {
      pause(true);
      controls();
    }
  });
  seek.oninput = () => changePosition(Number(seek.value));
  checkpoint.onchange = () => changePosition(Number(checkpoint.value));
  lab.addEventListener('click', e => {
    const action = e.target.closest('[data-act]')?.dataset.act;
    if (action === 'retry') choose(board.id);
    if (!selection) return;
    if (action === 'play') playback();
    if (action === 'prev' || action === 'next')
      changePosition(position() + (action === 'prev' ? -1 : 1), inWindow());
    if (action === 'reset') changePosition(inWindow() ? selection.middle : selection.start, inWindow(), true);
    if (action === 'csv') csvExport(selection);
    if (action === 'widen') change('waveforms', true);
    const target = e.target.closest('#text-display');
    if (target) {
      const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(target.getScreenCTM().inverse());
      const x = Math.max(0, Math.min(79, Math.floor((point.x - 23) / 9.45))),
        y = Math.max(0, Math.min(23, Math.round((point.y - 46) / 22.83)));
      changePosition(y * 80 + x, false, selection.overview);
    }
  });
  return (key, position) => {
    const machine = machines.find(item => item.key === key);
    const tab = $('#board-' + machine.id);
    change(position === undefined ? 'simulation' : 'schematic');
    selectTab(tab, true, position);
    host.scrollIntoView({ block: 'start' });
  };
}
