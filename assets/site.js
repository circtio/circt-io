const menu = document.querySelector('.hamburger');
const nav = document.querySelector('#navigation');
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
    document.getElementById(item.hash.slice(1)).hidden = !selected;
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

for (const element of document.querySelectorAll('[data-target]')) {
  const { target, action, control, pin, format } = element.dataset;
  const widget = document.getElementById(target);
  if (control === 'gate') {
    const gate = element.dataset.value;
    widget.addEventListener('sample', ({ detail }) => {
      const value = detail.pins[gate + '_out'];
      element.dataset.level = value;
      element.setAttribute('aria-label', gate.toUpperCase() + ', output ' + value);
      element.setAttribute('aria-pressed', String(gate === detail.gate));
    });
  }
  if (pin) {
    widget.addEventListener('sample', ({ detail }) => {
      const value = pin === 'ticks' ? detail.ticks : detail.pins[pin];
      if (value === undefined) return;
      element.textContent = format === 'hex' ? '$' + value.toString(16).toUpperCase().padStart(
        ['pc', 'addr'].includes(pin) ? 4 : 2, '0') : String(value);
    });
    continue;
  }
  element.setAttribute('aria-controls', target);
  element.addEventListener(element.matches('input') ? 'input' : 'click', async () => {
    await customElements.whenDefined('circt-widget');
    if (action) {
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

const picker = document.getElementById('pick-code');
if (picker) {
  const copy = document.getElementById('copy-code');
  const sample = document.getElementById('code-sample');
  const feedback = document.getElementById('copy-feedback');
  const initial = sample.textContent;
  const label = copy.lastChild;
  let timer;
  let generation = 0;
  function reset() {
    generation++;
    clearTimeout(timer);
    label.textContent = ' Copy HTML';
    icon(copy, 'copy');
    feedback.textContent = '';
  }
  picker.addEventListener('change', () => {
    reset();
    sample.textContent = initial.replace('demo="adder"', 'demo="' + picker.value + '"');
  });
  copy.addEventListener('click', async () => {
    reset();
    const request = generation;
    try {
      await navigator.clipboard.writeText(sample.textContent);
      if (request !== generation) return;
      label.textContent = ' Copied';
      icon(copy, 'check');
      feedback.textContent = 'Embed code copied';
    } catch {
      if (request !== generation) return;
      const range = document.createRange();
      range.selectNodeContents(sample);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      label.textContent = ' Text selected';
      feedback.textContent = 'Embed code selected for copying';
    }
    timer = setTimeout(reset, 2400);
  });
}
