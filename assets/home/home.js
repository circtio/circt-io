import '../copy.js';
import { $, $$, icon } from './ui.js';
import { loadRecording, machines } from './recordings.js';
import { mountCircuit } from './circuit.js';
import { mountSystems } from './systems.js';

let timer;
function notify(message) {
  clearTimeout(timer);
  $('#notice').textContent = message;
  timer = setTimeout(() => {
    $('#notice').textContent = '';
  }, 3500);
}

function menu() {
  const button = $('.hamburger'),
    nav = $('#navigation');
  function toggle(open) {
    button.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
    $('use', button).setAttribute('href', '/assets/icons.svg#' + (open ? 'x' : 'menu'));
  }
  button.onclick = () => toggle(!nav.classList.contains('open'));
  for (const name of ['click', 'focusin']) {
    document.addEventListener(name, event => {
      const target = event.target;
      if (!nav.classList.contains('open') || button.contains(target)) return;
      if (name === 'click' || !nav.contains(target)) toggle(false);
    });
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      toggle(false);
      button.focus();
    }
  });
}

function handheld(inspect) {
  const button = $('#hero-right'),
    screen = $('#hero-lcd'),
    caption = $('#hero-frame');
  const initial = machines.find(machine => machine.key === 'gameboy').start;
  const light = $('#key-light');
  let position = initial,
    player,
    replayed = false,
    generation = 0;
  const label = button.innerHTML;
  button.disabled = false;
  button.onclick = async () => {
    const playback = ++generation;
    cancelAnimationFrame(player);
    replayed = !replayed;
    button.dataset.replayed = String(replayed);
    button.innerHTML = replayed ? 'Reset input ' + icon('reset') : label;
    button.title = replayed
      ? 'Return to the first frame of Level 1'
      : 'Replay a recorded press of the Right button';
    if (!replayed) {
      position = initial;
      light.setAttribute('visibility', 'hidden');
      screen.setAttribute('href', '/assets/home/level-1.png');
      caption.textContent = '801';
      return;
    }
    try {
      const { events, pins } = await loadRecording('game-boy');
      if (playback !== generation) return;
      const joypad = pins.indexOf('joystick');
      const start = performance.now(),
        last = events.length - 1;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      function paint(time) {
        position = reduced ? last : Math.min(last, initial + Math.floor(Math.max(time - start, 0) / 30));
        const { frame, rows, screen: image } = events[position];
        const input = rows[Math.floor(rows.length / 2)][joypad];
        light.setAttribute('visibility', input & 1 ? 'hidden' : 'visible');
        screen.setAttribute('href', image);
        caption.textContent = frame;
        if (position < last) player = requestAnimationFrame(paint);
      }
      paint(start);
    } catch {
      if (playback !== generation) return;
      button.click();
      notify('Could not load the recorded input. Try again.');
    }
  };
  for (const link of $$('#game a')) {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      generation++;
      cancelAnimationFrame(player);
      if (location.hash !== '#gameboy') history.pushState(null, '', '#gameboy');
      inspect('gameboy', position);
    });
  }
}

function bookshelf() {
  const deck = $('.book-shelf'),
    covers = $$('.book-cover', deck),
    choices = $$('[data-book]');
  const trace = $('#reading'),
    title = $('#program-title'),
    program = $('#program');
  let current = covers.length - 1;
  const toggle = () => $('[data-demo]', choices[current]);
  function close() {
    trace.hidden = true;
    toggle().setAttribute('aria-expanded', 'false');
    program.replaceChildren();
  }
  function select(index, focus = false) {
    close();
    current = (index + covers.length) % covers.length;
    covers.forEach((cover, i) => {
      cover.setAttribute('aria-pressed', String(i === current));
      choices[i].hidden = i !== current;
    });
    $('#book-volume-number').textContent = choices[current].dataset.label;
    if (focus) covers[current].focus({ preventScroll: true });
  }
  covers.forEach((cover, i) => {
    cover.addEventListener('click', () => select(i));
    cover.addEventListener('keydown', event => {
      const keys = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: covers.length - 1 };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      select(keys[event.key], true);
    });
  });
  $('#book-previous').onclick = () => select(current - 1);
  $('#book-next').onclick = () => select(current + 1);
  $('#book-choice').addEventListener('click', event => {
    if (!event.target.closest('[data-demo]')) return;
    if (!trace.hidden) return close();
    const button = toggle();
    const widget = document.createElement('circt-widget');
    widget.setAttribute('view', 'inspect');
    for (const name of ['demo', 'preset', 'checkpoint']) widget.setAttribute(name, button.dataset[name]);
    title.textContent = $('h3', choices[current]).textContent + ' program trace';
    program.replaceChildren(widget);
    button.setAttribute('aria-expanded', 'true');
    trace.hidden = false;
    title.focus({ preventScroll: true });
    trace.scrollIntoView({ block: 'start' });
  });
  $('#close-reading').onclick = () => {
    close();
    toggle().focus();
    $('#books').scrollIntoView({ block: 'start' });
  };
}

// The old homepage also linked to labs in the journal and the docs. Keep
// those URLs useful without loading a row of offscreen simulators.
function bookmarks(inspect) {
  const example = $('#example');
  const labs = {
    gates: 'Logic gates',
    counter: 'Four-bit counter',
    alu: 'Arithmetic logic unit',
    apple2: 'Apple II'
  };
  const embedding = '/docs/tools/embedding#configure-an-embed';
  const pages = {
    agent: '/docs/tools/coding-agents',
    code: embedding,
    embed: embedding,
    architecture: '/docs/architecture/compilation-pipeline',
    design: '/docs/basics/ruby-dsl-fundamentals',
    test: '/docs/basics/testing-with-rspec',
    inspect: '/docs/tools/debugging',
    export: '/docs/synthesis/verilog-export'
  };
  const follow = () => {
    const key = location.hash.slice(1);
    if (Object.hasOwn(pages, key)) return location.replace(pages[key]);
    if (machines.some(board => board.key === key)) return inspect(key);
    if (['adder', 'components', 'features'].includes(key)) $('#circuit').scrollIntoView();
    if (Object.hasOwn(labs, key)) {
      $('h2', example).textContent = labs[key];
      const widget = document.createElement('circt-widget');
      widget.setAttribute('demo', key);
      widget.setAttribute('view', 'inspect');
      $('circt-widget', example)?.remove();
      example.append(widget);
      example.showModal();
    } else if (example.open) example.close();
  };
  example.addEventListener('close', () => {
    $('circt-widget', example)?.remove();
    if (Object.hasOwn(labs, location.hash.slice(1))) history.replaceState(null, '', '#examples');
  });
  window.addEventListener('hashchange', follow);
  follow();
}

menu();
mountCircuit(notify);
const inspect = mountSystems();
handheld(inspect);
bookshelf();
bookmarks(inspect);
