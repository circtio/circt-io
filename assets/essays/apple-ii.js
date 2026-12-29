function addressAtlas(panel, screen) {
  const first = 0x400;
  const hex = value => '$' + value.toString(16).toUpperCase().padStart(4, '0');
  const slider = panel.querySelector('input');
  const address = panel.querySelector('[data-a2-address]');
  const result = panel.querySelector('[data-a2-result]');
  const strips = panel.querySelector('.a2-strips');
  const rows = [];
  const bits = [];
  let offset = Number(slider.value) - first;

  // One marker travels between eight 128-byte strips. Each of the first
  // three 40-byte sections in a strip belongs to a different screen line.
  const marker = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const cursor = document.createElementNS(marker.namespaceURI, 'rect');
  marker.setAttribute('viewBox', '0 0 128 1');
  marker.setAttribute('preserveAspectRatio', 'none');
  cursor.setAttribute('width', '1');
  cursor.setAttribute('height', '1');
  marker.append(cursor);

  for (let block = 0; block < 8; block++) {
    const label = document.createElement('span');
    label.textContent = hex(first + block * 128);
    const row = document.createElement('div');
    row.className = 'a2-strip';
    for (let group = 0; group < 4; group++) {
      const segment = document.createElement('span');
      if (group < 3) segment.textContent = String(block + 1 + group * 8);
      else segment.className = 'a2-gap';
      row.append(segment);
    }
    row.addEventListener('click', event => {
      const rect = row.getBoundingClientRect();
      const index = Math.floor(128 * (event.clientX - rect.left) / rect.width);
      choose(block * 128 + Math.min(127, Math.max(0, index)));
    });
    strips.append(label, row);
    rows.push(row);
  }

  for (const group of panel.querySelectorAll('[data-a2-bits]')) {
    const high = Number(group.dataset.a2Bits);
    for (let bit = high; bit >= (high === 9 ? 7 : 0); bit--) {
      const button = document.createElement('button');
      button.type = 'button';
      button.title = `Toggle A${bit} (${2 ** bit} bytes)`;
      button.setAttribute('aria-label', button.title);
      button.addEventListener('click', () => choose(offset ^ (1 << bit)));
      group.append(button);
      bits.push([button, bit]);
    }
  }

  function show(value) {
    offset = value & 1023;
    const block = offset >> 7;
    const within = offset & 127;
    const group = Math.floor(within / 40);
    const position = group === 3 ? 'No visible cell' :
      `Line ${block + 1 + group * 8}, column ${1 + within % 40}`;
    address.textContent = hex(first + offset);
    result.textContent = position;
    slider.value = String(first + offset);
    slider.setAttribute('aria-valuetext', address.textContent + ', ' + position);
    rows.forEach((row, index) => {
      row.classList.toggle('a2-active', index === block);
      for (let col = 0; col < 4; col++) {
        row.children[col].classList.toggle('a2-location', index === block && col === group);
      }
    });
    if (marker.parentNode !== rows[block]) rows[block].append(marker);
    cursor.setAttribute('x', String(within));
    for (const [button, bit] of bits) {
      const on = Boolean(offset & (1 << bit));
      button.setAttribute('aria-pressed', String(on));
      button.textContent = on ? '1' : '0';
    }
  }

  function choose(value) {
    show(value);
    screen.control?.('address', first + offset);
  }
  slider.addEventListener('input', () => choose(slider.valueAsNumber - first));
  for (const button of panel.querySelectorAll('[data-a2-move]')) {
    button.addEventListener('click', () => choose(offset + Number(button.dataset.a2Move)));
  }
  for (const button of document.querySelectorAll('[data-a2-jump]')) {
    button.addEventListener('click', () => choose(Number(button.dataset.a2Jump) - first));
  }
  screen.addEventListener('sample', event => show(event.detail.pins.addr - first));
  show(offset);
}

const atlas = document.querySelector('.a2-atlas');
const screen = document.getElementById('screen');
if (atlas && screen) addressAtlas(atlas, screen);
