// Clipboard permissions may resolve out of order or be unavailable on an
// embedded host. In that case leave the correct text selected for manual copy.
export function copier(control, source, feedback) {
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

const root = document.querySelector('main') ?? document;
for (const control of root.querySelectorAll('[data-copy-text]')) {
  const source = control.closest('.install, .lab-command, .lab-source, .source-excerpt, [data-stage]')?.querySelector('code');
  if (source) copier(control, source);
}
