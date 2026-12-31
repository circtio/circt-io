export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const escape = value =>
  String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export const hex = (value, digits = 2) => (value >>> 0).toString(16).toUpperCase().padStart(digits, '0');
export const decimal = n => n.toLocaleString('en-US');

const paths = {
  right: 'M4 12h16m-7-7 7 7-7 7',
  down: 'M12 4v16m-7-7 7 7 7-7',
  next: 'M9 5l7 7-7 7',
  prev: 'M15 5l-7 7 7 7',
  out: 'M5 19 19 5M6 5h13v13',
  code: 'M7 6l-5 6 5 6M17 6l5 6-5 6M14 3l-4 18',
  run: 'M5 4v16l14-8Z',
  pause: 'M8 5v14M16 5v14',
  step: 'M5 5v14l10-7Z M19 5v14',
  reset: 'M4 10a8.5 8.5 0 1 1 .5 6M4 4v6h6',
  close: 'M5 5l14 14M19 5 5 19',
  desktop: 'M2 4h20v13H2zM12 17v4M7 21h10',
  terminal: 'm4 5 7 7-7 7m10 0h7',
  save: 'M12 2v13m5-5-5 5-5-5M4 16v5h16v-5',
  wave: 'M2 15h5V6h6v12h5V9h4',
  circuit: 'M2 4h7v6H2ZM15 14h7v6h-7ZM9 7h3v10h3',
  check: 'M4 12l5 5 11-11',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6',
  book: 'M12 5C10 3 5 3 2 4v15c3-1 8-1 10 1 2-2 7-2 10-1V4c-3-1-8-1-10 1ZM12 5v15',
  cpu: 'M5 5h14v14H5ZM9 9h6v6H9ZM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  mos6502: 'M5 2h14v20H5zM9 2a3 3 0 0 0 6 0M2 6h3m-3 4h3m-3 4h3m-3 4h3M19 6h3m-3 4h3m-3 4h3m-3 4h3',
  gameboy: 'M6 2h12q2 0 2 2v14l-4 4H6q-2 0-2-2V4q0-2 2-2ZM8 6h8v5H8ZM7 16h4m-2-2v4m6-1h.5m1.5-2h.5',
  riscv: 'M3 4h18v16H3ZM7 9l3 3-3 3m6 0h4'
};

export function icon(name) {
  if (!paths[name]) throw new Error('Unknown icon ' + name);
  return `<svg aria-hidden="true" viewBox="0 0 24 24" class="icon" stroke="currentColor" stroke-width="1.8"
    stroke-linejoin="round" stroke-linecap="round" fill="${['run', 'step'].includes(name) ? 'currentColor' : 'none'}">
    <path d="${paths[name]}"/></svg>`;
}

export function tabList(list, onSelect) {
  const tabs = $$('[role=tab]', list);
  function select(tab, focus, position) {
    for (const item of tabs) {
      item.setAttribute('aria-selected', String(item === tab));
      item.tabIndex = item === tab ? 0 : -1;
    }
    if (focus) tab.focus({ preventScroll: true });
    onSelect(tab, position);
  }
  list.addEventListener('click', event => {
    const tab = event.target.closest('[role=tab]');
    if (tab) select(tab);
  });
  list.addEventListener('keydown', event => {
    const i = tabs.indexOf(event.target);
    const keys = {
      ArrowLeft: (i + tabs.length - 1) % tabs.length,
      ArrowRight: (i + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1
    };
    if (i < 0 || !Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    select(tabs[keys[event.key]], true);
  });
  return select;
}

export function viewTabs(host, state, render) {
  const list = $('.demo-tabs', host);
  const select = tabList(list, tab => {
    state.view = host.dataset.view = tab.dataset.view;
    for (const panel of $$('.demo-panel', host)) {
      panel.hidden = panel.id !== tab.getAttribute('aria-controls');
      // Only the physical adder has persistent controls and input focus.
      if (panel.hidden && !panel.hasAttribute('data-persistent')) panel.replaceChildren();
    }
    render(state.view);
  });
  return (view, focus = false) => select($('[data-view="' + view + '"]', list), focus);
}
