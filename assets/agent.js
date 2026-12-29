// The browser evaluates the same gates as the Ruby starter. Each run asks
// the embed for new measurements, using the independent regression worker.
export function wireAgentExample(panel, gates) {
  const patch = panel.querySelector('[data-patch]');
  const rerun = panel.querySelector('[data-rerun]');
  const operator = panel.querySelector('[data-operator]');
  const status = panel.querySelector('[data-result]');
  const rows = panel.querySelector('[data-vectors]');
  const binary = n => n.toString(2).padStart(2, '0');
  let fixed = false;
  let running = false;

  function finish(message, state) {
    running = false;
    panel.dataset.verification = state;
    status.textContent = message;
    patch.disabled = rerun.disabled = false;
  }

  function run() {
    if (running) return;
    running = true;
    status.textContent = 'Simulating four input pairs…';
    panel.dataset.verification = 'running';
    rows.replaceChildren();
    patch.disabled = rerun.disabled = true;
    gates.runTests();
  }

  gates.addEventListener('testerror', ({ detail }) => {
    if (running) finish(detail.message, 'error');
  });
  gates.addEventListener('testresult', ({ detail: { results } }) => {
    if (!running) return;
    const measured = results.filter(row => row.signal === (fixed ? 'xor_out' : 'or_out'));
    const fragment = document.createDocumentFragment();
    let passed = 0;
    for (let vector = 0; vector < 4; vector++) {
      const a = vector >> 1, b = vector & 1;
      const carry = results.find(r => r.ticks === vector && r.signal === 'and_out')?.actual;
      const sum = measured.find(r => r.ticks === vector)?.actual;
      if (![carry, sum].every(value => value === 0 || value === 1)) {
        finish('Missing gate measurement. Run the tests again.', 'error');
        return;
      }
      const actual = (carry << 1) | sum;
      const ok = actual === a + b;
      if (ok) passed++;
      const tr = document.createElement('tr');
      for (const cell of [a, b, binary(a + b), binary(actual), ok ? 'PASS' : 'FAIL']) {
        tr.insertCell().textContent = cell;
      }
      tr.dataset.check = ok ? 'pass' : 'fail';
      fragment.append(tr);
    }
    rows.replaceChildren(fragment);
    finish(passed + ' of 4 tests passed', passed === 4 ? 'pass' : 'fail');
  });

  patch.addEventListener('click', () => {
    fixed = !fixed;
    patch.textContent = fixed ? 'Restore OR' : 'Apply XOR patch';
    operator.textContent = fixed ? '^' : '|';
    run();
  });
  rerun.addEventListener('click', run);
  const visible = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      visible.disconnect();
      customElements.whenDefined('circt-widget').then(run);
    }
  }, { rootMargin: '240px' });
  visible.observe(panel);
}
