// Install the dialog while the lab is empty. Moving a mounted circt-widget
// disconnects its iframe and discards the simulation and its trace.
const panels = document.querySelectorAll('#quartz-body :is(.lab-panel, .embed-preview)');
if (window.HTMLDialogElement?.prototype.showModal) panels.forEach(prepareCircuit);

function prepareCircuit(panel, index) {
  if (panel.childElementCount) return;
  const slot = panel.parentElement;
  const preview = panel.classList.contains('embed-preview');
  const holder = document.createElement('div');
  holder.className = 'docs-circuit-holder';
  const dialog = document.createElement('dialog');
  dialog.className = 'docs-circuit';
  dialog.id = 'docs-circuit-' + index;
  dialog.open = true; // Inline, non-modal until the reader chooses Expand.
  dialog.setAttribute('aria-label', preview ? 'Circuit preview' : slot.querySelector('strong').textContent);
  const expand = document.createElement('button');
  expand.type = 'button';
  expand.className = 'docs-circuit-expand';
  expand.setAttribute('aria-haspopup', 'dialog');
  expand.setAttribute('aria-controls', dialog.id);
  expand.innerHTML = `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20">
    <path d="M12 3h5v5m0-5-6 6M8 17H3v-5m0 5 6-6"/></svg>Expand circuit`;
  const bar = document.createElement('div');
  bar.className = 'docs-circuit-bar';
  bar.innerHTML = `<strong></strong><button type="button"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20">
    <path d="M17 8h-5V3m0 5 6-6M3 12h5v5m0-5-6 6"/></svg>Restore inline view</button>`;
  panel.before(holder);
  holder.append(dialog);
  dialog.append(bar, panel);
  if (preview) holder.prepend(expand);
  else slot.querySelector('.lab-launch').after(expand);

  let readerPosition;
  let events;
  const restore = bar.querySelector('button');
  expand.addEventListener('click', () => {
    bar.querySelector('strong').textContent = preview
      ? slot.querySelector('#pick-code').selectedOptions[0].textContent
      : dialog.getAttribute('aria-label');
    readerPosition = expand.getBoundingClientRect().top;
    holder.style.height = holder.offsetHeight + 'px';
    dialog.close();
    dialog.showModal();
    dialog.scrollTop = 0;
    restore.focus({ preventScroll: true });

    // Escape inside the same-origin frame doesn't bubble to Quartz. Give a
    // nested probe or sharing dialog the first Escape, then restore the lab.
    const frame = panel.querySelector('iframe') ?? panel.querySelector('circt-widget')?.shadowRoot?.querySelector('iframe');
    events = new AbortController();
    const options = { signal: events.signal };
    // Quartz search handles Escape at document level even when search is
    // closed. Keep modal keystrokes here so the browser can dismiss it.
    dialog.addEventListener('keydown', event => event.stopPropagation(), options);
    function listen() {
      frame.contentDocument?.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || event.defaultPrevented || frame.contentDocument.querySelector('dialog[open]')) return;
        event.preventDefault();
        dialog.close();
      }, options);
    }
    if (frame) {
      frame.addEventListener('load', listen, options);
      listen();
    }
  });
  restore.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (dialog.open) return; // The switch from inline to modal has completed.
    events.abort();
    dialog.open = true;
    holder.style.height = '';
    expand.focus({ preventScroll: true });
    // Anchor restoration to the control, including after a rotation or
    // resize has changed the height of the article above it.
    const inset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const offset = Math.min(Math.max(readerPosition, inset), window.innerHeight - expand.offsetHeight - 8);
    window.scrollBy({ top: expand.getBoundingClientRect().top - offset, behavior: 'instant' });
  });
}
