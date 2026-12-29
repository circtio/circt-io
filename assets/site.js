import './labs.js';
import { wireAgentExample } from './agent.js';

const exercise = document.querySelector('[data-verification]');
if (exercise) wireAgentExample(exercise, document.getElementById('truth'));

const menu = document.querySelector('.hamburger');
const nav = document.querySelector('#navigation');
for (const link of nav.querySelectorAll('a')) {
  if (link.pathname === '/blog/' && location.pathname.startsWith('/blog/')) link.setAttribute('aria-current', 'location');
}
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const icon = (el, name) => el.querySelector('use').setAttribute('href', '/assets/icons.svg#' + name);
function toggle(open) {
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
  icon(menu, open ? 'x' : 'menu');
}
menu.addEventListener('click', () => toggle(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', event => {
  if (nav.classList.contains('open') && !menu.contains(event.target)) toggle(false);
});
document.addEventListener('focusin', event => {
  if (nav.classList.contains('open') && !menu.contains(event.target) && !nav.contains(event.target)) toggle(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    toggle(false);
    menu.focus();
  }
});

// Keep deep links to individual experiments and to the previous site working.
const redirects = { features: 'examples', components: 'examples', code: 'embed' };
const groups = [...document.querySelectorAll('[data-tabs]')];

function switchPanel(group, link) {
  for (const item of group.querySelectorAll('a')) {
    const selected = link === item;
    item.setAttribute('aria-selected', String(selected));
    item.tabIndex = selected ? 0 : -1;
    const id = item.hash.slice(1);
    document.getElementById(id).hidden = !selected;
    const stage = document.querySelector('[data-stage="' + id + '"]');
    if (stage) stage.hidden = !selected;
  }
}

function followHash() {
  const id = location.hash.slice(1);
  if (Object.hasOwn(redirects, id)) document.getElementById(redirects[id])?.scrollIntoView();
  for (const group of groups) {
    const link = [...group.children].find(item => item.hash === location.hash);
    if (!link) continue;
    switchPanel(group, link);
    document.getElementById(group.dataset.tabs).scrollIntoView({ block: 'start' });
  }
}
for (const group of groups) {
  const items = [...group.querySelectorAll('a')];
  group.setAttribute('role', 'tablist');
  for (const [i, item] of items.entries()) {
    const name = item.hash.slice(1);
    const panel = document.getElementById(name);
    item.id = 'tab-' + name;
    item.setAttribute('aria-controls', name);
    item.setAttribute('role', 'tab');
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', item.id);
    item.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      switchPanel(group, item);
      if (location.hash !== item.hash) history.pushState({}, '', item.hash);
    });
    item.addEventListener('keydown', event => {
      const keys = { ArrowRight: (i + 1) % items.length, ArrowLeft: (i + items.length - 1) % items.length,
        Home: 0, End: items.length - 1, ' ': i };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      const target = items[keys[event.key]];
      target.focus();
      target.click();
    });
  }
  switchPanel(group, items[0]);
}
window.addEventListener('hashchange', followHash);
if (groups.length) followHash();

// Let the CPU execute the opening instructions in its worker. A command
// queued by the reader during startup takes precedence over this seek.
for (const circuit of document.querySelectorAll('circt-widget[data-start-clock]')) {
  circuit.addEventListener('ready', () => {
    if (circuit.dataset.startClock) circuit.control('seek', Number(circuit.dataset.startClock));
  }, { once: true });
}

for (const element of document.querySelectorAll('[data-target]')) {
  const { target, action, control, pin, format } = element.dataset;
  const widget = document.getElementById(target);
  if (!widget) continue;
  if (element.closest('.source') && control === 'gate') {
    const gate = element.dataset.value;
    const output = gate + '_out';
    // The active diagram includes one output even when its input is
    // selected. Follow the inspected vector, including a historical one.
    widget.addEventListener('inspect', ({ detail }) => {
      const value = detail.pins[output];
      element.dataset.level = value;
      element.setAttribute('aria-label', gate.toUpperCase() + ', output ' + value);
      element.setAttribute('aria-pressed', String(detail.probes?.split(',').includes(output) ?? detail.signal === output));
    });
  }
  if (pin) {
    widget.addEventListener(element.hasAttribute('data-history') ? 'inspect' : 'sample', ({ detail }) => {
      const value = pin === 'ticks' ? detail.ticks : detail.pins[pin];
      if (value === undefined) { element.textContent = '—'; return; }
      element.textContent = format === 'hex' ? '$' + value.toString(16).toUpperCase().padStart(
        element.dataset.width ? Number(element.dataset.width) : ['pc', 'addr', 'pc_out', 'mem_addr', 'operand', 'nextAddr', 'target', 'latch'].includes(pin) ? 4 : 2, '0') : String(value);
    });
    continue;
  }
  element.setAttribute('aria-controls', target);
  element.addEventListener(element.matches('input') ? 'input' : 'click', async () => {
    await customElements.whenDefined('circt-widget');
    delete widget.dataset.startClock;
    if (element.dataset.until) {
      widget.runUntil(element.dataset.until, Number(element.dataset.value));
    } else if (action) {
      widget.action(action);
      if (action === 'run' || action === 'step') {
        const rect = widget.getBoundingClientRect();
        // A step above the fold should reveal its result. Later paragraphs
        // already visualize the same sample nearby, so retain their position.
        if ((action === 'run' && rect.bottom <= 0) || (rect.top > 0 && rect.bottom > innerHeight)) widget.scrollIntoView({
          block: 'center', behavior: reduce.matches ? 'instant' : 'smooth'
        });
      }
    } else if (control) {
      const value = element.dataset.value ?? element.value;
      widget.control(control, Number.isFinite(Number(value)) ? Number(value) : value);
    }
  });
}

const outline = document.querySelector('.essay-toc details');
if (outline) {
  const desktop = matchMedia('(min-width:1510px)');
  outline.open = desktop.matches;
  desktop.addEventListener('change', () => { outline.open = desktop.matches; });
  const sections = [...outline.querySelectorAll('a')].map(link => [link, document.querySelector(link.hash)]);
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
