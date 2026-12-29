import { catalog, embedCode, frameHeight, validOptions } from '/embed/v1/options.js';

const root = document.querySelector('main') ?? document;
const lookup = name => catalog.find(item => item.demo === name);
const make = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const button = (text, cls) => {
  const b = make('button', text, cls);
  b.type = 'button';
  return b;
};
function widget(demo, options) {
  const el = make('circt-widget');
  el.setAttribute('demo', demo);
  el.setAttribute('loading', 'eager');
  for (const [key,value] of Object.entries(options)) if (value) el.setAttribute(key, value);
  return el;
}

// Clipboard permissions may resolve out of order or be unavailable on an
// embedded host. In that case leave the correct text selected for manual copy.
function copier(control, source, feedback) {
  const label = control.querySelector('span') ?? control;
  const initial = label.textContent;
  let timer, generation = 0;
  function reset() {
    generation++;
    clearTimeout(timer);
    label.textContent = initial;
    if (feedback) feedback.textContent = '';
  }
  control.addEventListener('click', async () => {
    reset();
    const current = generation;
    const code = source.textContent;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      if (generation !== current) return;
      label.textContent = 'Copied';
      if (feedback) feedback.textContent = 'Embed code copied';
    } catch {
      if (generation !== current) return;
      const range = document.createRange();
      range.selectNodeContents(source);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      label.textContent = 'Text selected';
      if (feedback) feedback.textContent = 'Embed code selected for copying';
    }
    timer = setTimeout(reset, 2400);
  });
  return reset;
}

for (const control of root.querySelectorAll('[data-copy-text]')) {
  const source = control.closest('.install, .lab-command, .agent-task, .lab-source, .source-excerpt, [data-stage]')?.querySelector('code');
  if (source) copier(control, source);
}

// Reference pages deliberately defer loading Wasm until the reader opens a lab.
for (const slot of root.querySelectorAll('[data-lab]')) {
  const model = lookup(slot.dataset.lab);
  if (!model) continue;
  const preset = slot.dataset.preset || '';
  const title = model.presets[preset] ?? model.title;
  const launch = button('Open live circuit', 'lab-launch');
  const panel = make('div', '', 'lab-panel');
  const bar = make('div', '', 'lab-bar');
  bar.append(make('strong', title), launch);
  slot.append(bar, panel);
  launch.setAttribute('aria-expanded','false');
  launch.addEventListener('click', async () => {
    const open = launch.getAttribute('aria-expanded') !== 'true';
    launch.setAttribute('aria-expanded', String(open));
    launch.textContent = open ? 'Close circuit' : 'Open live circuit';
    if (!open) return panel.replaceChildren();
    await import('/embed/v1/embed.js');
    if (launch.getAttribute('aria-expanded') === 'true') {
      panel.replaceChildren(widget(model.demo, { preset, view: 'inspect' }));
    }
  });
}

function configure(slot) {
  const form = make('form', '', 'embed-form');
  const settings = make('div', '', 'embed-fields');
  const pins = make('div', '', 'embed-pins');
  const preview = make('div', '', 'embed-preview');
  const output = make('div', '', 'embed-markup');
  const text = make('pre');
  const code = make('code');
  code.id = 'code-sample';
  const copy = button('Copy HTML');
  copy.id = 'copy-code';
  const feedback = make('span');
  feedback.setAttribute('role','status');
  feedback.id = 'copy-feedback';
  const option = (title, id, choices) => {
    const label = make('label', title);
    const select = make('select');
    select.id = id;
    for (const [value, caption] of Object.entries(choices)) select.add(new Option(caption, value));
    label.append(select);
    settings.append(label);
    return select;
  };
  const pick = option('Circuit', 'pick-code', Object.fromEntries(catalog.map(c => [c.demo, c.title])));
  const view = option('View', 'pick-view', { inspect: 'Inspect · schematic and waveforms', compact: 'Compact', cutaway: 'Cutaway' });
  const preset = option('Program', 'pick-preset', {});
  const checkpoint = option('Checkpoint', 'pick-checkpoint', {});
  const format = option('HTML format', 'pick-format', { element: 'Custom element', iframe: 'iframe' });
  const height = make('input');
  height.type = 'number';
  height.min = '100';
  height.max = '3000';
  const frameSize = make('label','Height (px)');
  frameSize.append(height);
  settings.append(frameSize);
  const show = button('Preview circuit', 'lab-launch');
  const controls = make('div', '', 'lab-bar');
  const previewTitle = make('strong','Embed code');
  const reset = copier(copy, code, feedback);
  const notice = make('p', '', 'embed-note');
  const resetPins = button('Reset inputs', 'reset-pins');
  notice.textContent = 'Initial values apply when the simulator starts. Inputs remain editable during simulation.';
  if (slot.closest('#quartz-body')) { pick.value = 'alu'; view.value = 'inspect'; }
  controls.append(previewTitle, feedback, copy);
  text.append(code);
  output.append(controls, text);
  form.append(settings, notice, pins, resetPins, show);
  slot.append(form,output,preview);
  form.addEventListener('submit', e => e.preventDefault());
  show.setAttribute('aria-expanded','false');
  let visible = false;
  let revision = 0;
  let previous = '';
  let selection = {};
  let listening;
  let program;
  let currentPreset;
  function update() {
    reset();
    const request = ++revision;
    const demo = pick.value;
    const options = { view: view.value, preset: preset.value, checkpoint: checkpoint.value, ...selection };
    const controls = [...pins.querySelectorAll('input, select')];
    const values = Object.fromEntries(controls.map(el => [el.name, Number(el.value)]));
    const fields = controls.filter(el => {
      const when = program?.inputs.find(item => item.name === el.name)?.visibleWhen;
      const hidden = when && !Object.entries(when).every(([key, expected]) => values[key] === expected);
      el.parentElement.hidden = el.disabled = !!hidden;
      return !hidden;
    });
    const custom = fields.filter(el => el.value !== el.dataset.initial);
    resetPins.hidden = !custom.length;
    if (custom.length) options.inputs = (program ? custom : fields).map(el => el.name + '=' + values[el.name]).join(',');
    const iframe = format.value === 'iframe';
    frameSize.hidden = height.disabled = !iframe;
    const valid = form.checkValidity() && validOptions(demo, options);
    copy.disabled = !valid;
    if (!valid) {
      listening?.abort();
      code.textContent = 'Check the input ranges before copying.';
      preview.replaceChildren();
      previous = '';
      return;
    }
    const base = 'https://circt.io/embed/v1/';
    const markup = () => {
      const html = embedCode(base, demo, options, format.value);
      code.textContent = iframe ? html.replace(/height="\d+"/, 'height="' + height.value + '"') : html;
    };
    markup();
    if (!visible) { listening?.abort(); preview.replaceChildren(); previous = ''; return; }
    if (code.textContent === previous) return;
    listening?.abort();
    listening = new AbortController();
    // Update the copy target in place. Replacing a preview on a wire click
    // would discard the sample history that the reader is inspecting.
    function selected({ signal, probes }) {
      if (signal === selection.probe && probes === selection.probes) return;
      const next = { probe: signal, probes };
      if (!validOptions(demo, { ...options, ...next })) return;
      selection = next;
      Object.assign(options, next);
      reset();
      markup();
      previous = code.textContent;
    }
    if (iframe) {
      const frame = make('iframe');
      frame.title = lookup(demo).title + ' simulator preview';
      frame.height = height.value;
      const search = new URLSearchParams({ demo, host: location.origin });
      for (const [key, value] of Object.entries(options)) if (value) search.set(key, value);
      frame.src = '/embed/v1/index.html?' + search;
      window.addEventListener('message', event => {
        if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
        if (event.data?.type === 'circt:listening') {
          frame.contentWindow.postMessage({ type: 'circt:visibility', visible: true }, location.origin);
        }
        if (event.data?.type === 'circt:inspect') selected(event.data);
      }, { signal: listening.signal });
      preview.replaceChildren(frame);
      previous = code.textContent;
    } else {
      import('/embed/v1/embed.js').then(() => {
        if (revision !== request) return;
        const circuit = widget(demo, options);
        circuit.addEventListener('inspect', event => selected(event.detail));
        preview.replaceChildren(circuit);
        previous = code.textContent;
      });
    }
  }

  function refreshPins() {
    const model = lookup(pick.value);
    pins.replaceChildren();
    const point = program?.checkpoints.find(item => item.id === checkpoint.value);
    const generic = model.demo === 'cpu' && preset.value ? {} : model.inputs;
    const inputs = program?.inputs ?? Object.entries(generic).map(([name, [min, max, value]]) =>
      ({ name, label: name, min, max, value }));
    notice.hidden = !inputs.length;
    for (const { name, min, max, value, choices, label: title } of inputs) {
      const caption = name === 'program' ? 'Workload' : title;
      const label = make('label', choices ? caption : caption + ' (' + min + '…' + max + ')');
      const input = make(choices ? 'select' : 'input');
      const initial = point?.inputs?.[name] ?? value;
      if (choices) {
        for (const [id, text] of choices) input.add(new Option(text, id, initial === id, initial === id));
      } else Object.assign(input, { type: 'number', min, max, defaultValue: initial });
      Object.assign(input, { name, required: true });
      input.dataset.initial = String(initial);
      label.append(input);
      pins.append(label);
    }
    pins.classList.toggle('program-pins', !!program);
  }
  function refresh() {
    selection = {};
    const model = lookup(pick.value);
    const game = model.demo === 'gameboy';
    if (view.value === 'cutaway' && !game) view.value = 'compact';
    view.options[2].disabled = view.options[2].hidden = !game;
    const choices = Object.entries(model.presets);
    const previousPreset = preset.value;
    preset.replaceChildren(new Option('Default', ''), ...choices.map(([id,title]) => new Option(title, id)));
    preset.parentElement.hidden = !choices.length || view.value === 'cutaway';
    const sameModel = preset.dataset.demo === pick.value;
    if (sameModel && view.value !== 'cutaway') preset.value = previousPreset;
    preset.dataset.demo = pick.value;
    height.value = frameHeight(model.demo, view.value, preset.value);
    height.required = true;
    // Switching between views doesn't reset the experiment a reader set up.
    if (!sameModel || currentPreset !== preset.value) {
      currentPreset = preset.value;
      program = model.programs.find(p => p.preset === currentPreset);
      checkpoint.parentElement.hidden = checkpoint.disabled = !program;
      checkpoint.replaceChildren();
      for (const point of program?.checkpoints ?? []) {
        checkpoint.add(new Option(point.tick + ' · ' + point.label, point.id));
      }
      refreshPins();
    }
    update();
  }
  show.addEventListener('click', () => {
    visible = !visible;
    show.setAttribute('aria-expanded', String(visible));
    show.textContent = visible ? 'Close preview' : 'Preview circuit';
    update();
  });
  resetPins.addEventListener('click', () => { refreshPins(); update(); show.focus(); });
  pick.addEventListener('change',refresh);
  view.addEventListener('change',refresh);
  preset.addEventListener('change', refresh);
  checkpoint.addEventListener('change', () => {
    selection = {};
    refreshPins();
    update();
  });
  format.addEventListener('change',update);
  height.addEventListener('input', update);
  pins.addEventListener('input', update);
  refresh();
}
for (const slot of root.querySelectorAll('[data-embed-config]')) configure(slot);
