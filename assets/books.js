const filter = document.querySelector('[data-book-search]');
if (filter) {
  filter.parentElement.hidden = false;
  const groups = [...document.querySelectorAll('.journal-group')];
  const status = document.querySelector('.filter-status');
  const normalize = text => text.toLowerCase().normalize('NFKC').replaceAll(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const search = () => {
    const query = normalize(filter.value);
    const terms = query.split(' ');
    let total = 0;
    for (const group of groups) {
      const name = group.querySelector('h2').textContent;
      let matches = 0;
      for (const story of group.querySelectorAll('.story')) {
        const text = normalize([name, story.textContent, story.dataset.index].join(' '));
        story.hidden = !terms.every(word => text.includes(word));
        story.querySelector('p').hidden = !query;
        if (!story.hidden) matches++;
      }
      group.hidden = !matches;
      document.querySelector('.series-links a[href="#' + group.id + '"]').hidden = !matches;
      total += matches;
    }
    status.textContent = !query ? '' : !total ? 'No chapters match this search.' :
      total + (total === 1 ? ' matching chapter' : ' matching chapters');
  };
  filter.addEventListener('input', search);
  window.addEventListener('pageshow', search);
}

function responsiveMenu(menu, breakpoint) {
  const wide = matchMedia('(min-width:' + breakpoint + 'px)');
  menu.open = wide.matches;
  wide.addEventListener('change', () => { menu.open = wide.matches; });
  menu.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    menu.open = false;
    menu.querySelector('summary').focus();
  });
  menu.addEventListener('click', event => {
    if (!wide.matches && event.target.closest('a')) menu.open = false;
  });
}

const chapterList = document.querySelector('.book-menu details');
if (chapterList) {
  responsiveMenu(chapterList, 1140);
  if (chapterList.open) {
    const link = chapterList.querySelector('a[aria-current=page]');
    if (link.offsetTop + link.offsetHeight > chapterList.clientHeight) {
      chapterList.scrollTop = link.offsetTop - chapterList.clientHeight / 2;
    }
  }
}

const outline = document.querySelector('.essay-toc details');
if (outline) {
  responsiveMenu(outline, 1520);
  const sections = [...outline.querySelectorAll('a')].map(link => [link, document.getElementById(link.hash.slice(1))]);
  let selected = -1;
  let scheduled = false;
  function currentSection() {
    scheduled = false;
    const index = Math.max(0, sections.findLastIndex(([, node]) => node.getBoundingClientRect().top <= innerHeight * .24));
    if (index === selected || !sections.length) return;
    sections[selected]?.[0].removeAttribute('aria-current');
    sections[index][0].setAttribute('aria-current', 'location');
    selected = index;
  }
  currentSection();
  document.addEventListener('scroll', () => {
    if (!scheduled) requestAnimationFrame(currentSection);
    scheduled = true;
  }, { passive: true });
  new ResizeObserver(currentSection).observe(document.querySelector('.essay-body'));
}

// With scripts disabled, each SVG link jumps to a complete description and
// its source. With scripts enabled, keep the diagram in view while tracing.
for (const diagram of document.querySelectorAll('[data-architecture]')) {
  const parts = [...diagram.querySelectorAll('[data-info]')];
  const targets = [...diagram.querySelectorAll('.map-target')];
  const select = id => {
    if (!parts.some(el => el.dataset.info === id)) return;
    for (const el of parts) el.hidden = el.dataset.info !== id;
    for (const el of targets) el.setAttribute('aria-current', String(el.dataset.part === id));
    for (const el of diagram.querySelectorAll('[data-block]')) el.toggleAttribute('data-active', el.dataset.block === id);
    for (const el of diagram.querySelectorAll('[data-from]')) {
      if (el.dataset.from === id) el.dataset.direction = 'out';
      else if (el.dataset.to === id) el.dataset.direction = 'in';
      else delete el.dataset.direction;
    }
  };
  const fromHash = () => select(location.hash.startsWith('#block-') ? location.hash.slice(7) : diagram.dataset.architecture);
  fromHash();
  window.addEventListener('hashchange', fromHash);
  diagram.addEventListener('click', e => {
    const link = e.target.closest('[data-part]');
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const id = link.dataset.part;
    const target = targets.find(el => el.dataset.part === id);
    target.focus({ preventScroll: true });
    select(id);
    // Share the selected block without moving the diagram or adding a
    // history entry for every wire followed within the drawing.
    history.replaceState(history.state, '', link.hash);
    if (link !== target && target.getBoundingClientRect().top < 0) target.scrollIntoView({ block: 'center' });
  });
}

// A paragraph can be several screens from the probe it refers to. Preserve
// the exact control so the reader can resume the experiment from that line.
const back = document.querySelector('[data-return-to-text]');
if (back) {
  const figure = back.closest('.live-lab');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let origin;
  function reveal(element, block) {
    element.scrollIntoView({ block, behavior: reduced.matches ? 'instant' : 'smooth' });
  }
  document.querySelector('.essay-body').addEventListener('click', event => {
    const button = event.target.closest('button[data-target="machine"]');
    if (!button || figure.contains(button)) return;
    const rect = figure.getBoundingClientRect();
    if (rect.bottom >= innerHeight / 3 && rect.top <= innerHeight * .72 && rect.top >= -innerHeight / 2) return;
    origin = button;
    back.hidden = false;
    back.focus({ preventScroll: true });
    reveal(figure, 'start');
  });
  back.addEventListener('click', () => {
    back.hidden = true;
    origin.focus({ preventScroll: true });
    reveal(origin, 'center');
  });
}

// Assertions are evaluated against the last live worker message, never the
// historical cursor or the independent regression instance.
const checks = document.querySelector('.checkpoint-checks');
if (checks) {
  const machine = document.getElementById('machine');
  const cells = document.querySelectorAll('.essay-body td button[data-target="machine"]');
  if (cells.length) machine.addEventListener('inspect', ({ detail }) => {
    for (const cell of cells) {
      const { control, value } = cell.dataset;
      const observed = control === 'seek' ? detail.ticks : detail.pins[control];
      if (observed === Number(value)) cell.setAttribute('aria-current', 'true');
      else cell.removeAttribute('aria-current');
    }
  });
  // The 6502 trace pairs each completed bus transaction with the registers
  // after its edge. The reset sample precedes the first such transaction.
  const note = document.querySelector('.cursor-note');
  if (note && machine.getAttribute('demo') === 'mos6502') {
    const reset = document.createElement('p');
    reset.hidden = true;
    reset.className = 'cursor-note';
    reset.dataset.beforeTransfer = '';
    reset.textContent = 'Clock 0 shows the registers after reset. The first bus transfer appears at clock 1. A dash means no transaction has been sampled.';
    note.after(reset);
    machine.addEventListener('inspect', ({ detail }) => {
      note.hidden = detail.ticks === 0;
      reset.hidden = !note.hidden;
    });
  }
  const status = checks.querySelector('[role=status]');
  const rows = [...checks.querySelectorAll('[data-check]')];
  const tick = Number(checks.dataset.tick);
  let current;
  // A section link can land below a lazy iframe. Request the initial sample
  // when its prose first comes into view, without stepping or running the CPU.
  const readings = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    readings.disconnect();
    customElements.whenDefined('circt-widget').then(() => {
      if (!current) machine.requestTrace();
    });
  });
  readings.observe(checks);
  document.querySelectorAll('.essay-body output[data-target=machine]').forEach(o => readings.observe(o));
  machine.addEventListener('sample', () => readings.disconnect(), { once: true });
  function compare() {
    if (!current) return;
    let passed = 0;
    const match = current.ticks === tick;
    for (const row of rows) {
      const { check, hex } = row.dataset;
      const input = row.querySelector('input');
      const text = input.value.trim().replace(/^\$/, '0x');
      const valid = /^(?:0x[\da-f]+|0b[01]+|-?\d+)$/i.test(text) && Number.isSafeInteger(Number(text));
      input.setAttribute('aria-invalid', String(!valid));
      const actual = match ? current.pins[check] : undefined;
      const shown = +hex && actual !== undefined ? (actual >>> 0) : actual;
      const ok = valid && shown === Number(text);
      passed += Number(ok);
      row.querySelector('output').textContent = actual === undefined ? '—' :
        +hex ? '0x' + shown.toString(16).toUpperCase().padStart(+hex,'0') : String(shown);
      const result = !valid ? 'Invalid' : !match ? '—' : actual === undefined ? 'Missing' : ok ? 'Pass' : 'Fail';
      row.querySelector('span').textContent = result;
      row.dataset.result = result;
    }
    const message = match ? passed + ' / ' + rows.length + ' passed' : 'Outside checkpoint';
    if (status.textContent !== message) status.textContent = message;
    status.dataset.result = !match ? 'pending' : passed === rows.length ? 'pass' : 'fail';
  }
  const reset = () => {
    for (const row of rows) {
      const input = row.querySelector('input');
      input.value = input.defaultValue;
    }
    compare();
  };
  machine.addEventListener('sample', event => { current = event.detail; compare(); });
  checks.addEventListener('input', compare);
  checks.querySelector('[data-reset-checks]').addEventListener('click', reset);
  checks.querySelector('[data-action=restore]').addEventListener('click', reset);
}
