import assert from 'node:assert/strict';

const button = (root, name) => root.getByRole('button', { name, exact: true });

// The worker and the host page paint separately. Wait for each visible value
// at its own location, including when the same number appears in the prose.
function shows(root, selector, text) {
  return root.locator(selector).and(root.getByText(text, { exact: true })).waitFor();
}

async function appleII(page, frame) {
  await shows(frame, '[data-pin=addr]', '$0427');
  await button(page, 'take one step').tap();
  await shows(frame, '[data-pin=line]', 'Line 9 · Column 1');
  await shows(page, '[data-a2-result]', 'Line 9, column 1');

  await button(page, 'go to $0477').tap();
  await shows(frame, '[data-pin=addr]', '$0477');
  await button(page, 'step once').tap();
  await shows(frame, '[data-pin=addr]', '$0478');
  await shows(frame, '[data-pin=line]', 'No visible cell');
  await shows(page, '[data-a2-result]', 'No visible cell');

  // Crossing a page boundary changes the operand of STA in memory.
  await page.locator('[data-a2-jump="1279"]').tap();
  await shows(frame, '[data-register=X]', '$FF');
  await button(page, 'step the CPU').press('Enter');
  await shows(frame, '[data-pin=addr]', '$0500');
  await shows(page, '[data-pin=baseHigh]', '$05');
  assert.equal(await page.locator('[data-pin=x]').innerText(), '$00');
}

async function mos6502(page, frame) {
  const step = button(page, 'Step');
  // Predictions are available before the CPU reads either pointer byte.
  await shows(page, '[data-mos-expected]', '$7856');
  await shows(page, '[data-mos-first]', '—');
  await step.tap();
  await shows(frame, '[data-pin=addr]', '$12FF');
  await shows(page, '[data-mos-first]', '$12FF');
  await shows(page, '[data-mos-low]', '$56');
  await shows(page, '[data-mos-next]', '—');
  await step.press('Enter');
  await shows(frame, '[data-pin=addr]', '$1200');
  await shows(page, '[data-mos-next]', '$1200');
  await shows(page, '[data-mos-high]', '$78');
  await shows(page, '[data-mos-actual]', '—');
  await button(page, 'one last step').tap();
  await shows(frame, '[data-pin=pc]', '$7856');
  await shows(page, '[data-mos-linear]', '$9A56');
  await shows(page, '[data-mos-actual]', '$7856');

  const high = frame.locator('input[data-control=m1200]');
  await high.fill('9A');
  await high.press('Enter');
  await shows(frame, '[data-pin=pc]', '$9A56');
  await shows(page, '[data-mos-actual]', '$9A56');
  await shows(page, '[data-mos-next]', '$1200');
  await button(page, '$12FE').tap();
  await shows(page, '[data-mos-next]', '$12FF');
  await shows(frame, '[data-pin=pc]', '$5634');
  await button(page, 'Restore the $12FF example').tap();
  await button(page, 'write $78 to $1300').tap();
  await shows(page, '[data-mos-linear]', '$7856');
  // Identical target bytes can conceal a wrong read address.
  await shows(page, '[data-mos-actual]', '$7856');
  await shows(page, '[data-mos-next]', '$1200');
  await button(page, 'change $1200 to $79').tap();
  await shows(frame, '[data-pin=pc]', '$7956');
  await shows(page, '[data-mos-high]', '$79');
  await shows(page, '[data-mos-actual]', '$7956');
  await button(page, 'Rewind lookup').tap();
  await shows(page, '[data-mos-next]', '—');
  await shows(page, '[data-mos-actual]', '—');
  await button(page, 'Finish jump').tap();
  await shows(page, '[data-mos-actual]', '$7956');
  await button(page, 'Restore the original bytes').tap();
  await shows(frame, '[data-pin=pc]', '$7856');
  await shows(page, '[data-mos-linear]', '$9A56');
}

async function cpu8(page, frame) {
  const step = button(page, 'Step');
  for (let i = 0; i < 4; i++) await step.tap();
  await shows(frame, '[data-register=ACC]', '$08');
  assert.equal(await frame.locator('[data-register="$0F"]').innerText(), '$00');
  await button(page, 'one more step').tap();
  await shows(frame, '[data-register="$0F"]', '$08');

  await button(page, '253').tap();
  await shows(frame, '[data-register=PC]', '$20');
  for (let i = 0; i < 4; i++) await step.press('Enter');
  await shows(frame, '[data-register=PC]', '$26');
  await shows(frame, '[data-register=Z]', '1');
  assert.equal(await frame.locator('[data-register=ACC]').innerText(), '$00');

  await button(page, '253 + 3').tap();
  const clock = page.getByRole('slider', { name: 'Inspect a CPU8 clock' });
  await shows(page, '[data-clock]', 'Clock 14');
  await clock.press('ArrowRight');
  await clock.press('ArrowRight');
  await shows(page, '[data-clock]', 'Clock 16');
  assert.match(await page.locator('[data-registers]').innerText(), /ACC \$00.*Z 1/);
  await clock.press('ArrowRight');
  await clock.press('ArrowRight');
  await shows(page, '[data-bus]', 'Write $0F');
  await shows(page, '[data-pin=mem_write_en]', '1');
  await shows(page, '[data-pin=mem_data_out]', '$00');

  // Program values outside both presets must propagate to the trace.
  for (const [name, value, operand] of [['First byte', '91', '#$5B'], ['Second byte', '37', '#$25']]) {
    const input = frame.getByRole('spinbutton', { name });
    await input.fill(value);
    await input.press('Tab');
    await frame.getByText(operand, { exact: true }).waitFor({ state: 'attached' });
  }
  await shows(page, '[data-clock]', 'Clock 0');
  await button(page, 'Run to halt').tap();
  await shows(page, '[data-clock]', 'Clock 21');
  await shows(frame, '[data-register="$0F"]', '$80');
  assert.match(await page.locator('[data-registers]').innerText(), /ACC \$80.*\[\$0E\] \$5B.*\[\$0F\] \$80/);

  // Rewinding to the request must remove the committed byte from RAM.
  for (let i = 0; i < 3; i++) await clock.press('ArrowLeft');
  await shows(page, '[data-clock]', 'Clock 18');
  await shows(page, '[data-bus]', 'Write $0F');
  await shows(page, '[data-pin=mem_data_out]', '$80');
  await shows(frame, '[data-register="$0F"]', '$00');
  await button(page, 'Next clock').tap();
  await shows(page, '[data-clock]', 'Clock 19');
  await shows(page, '[data-pin=mem_write_en]', '0');
  await shows(frame, '[data-register="$0F"]', '$80');
}

async function riscV(page, frame) {
  await shows(frame, '.rv-decision b', 'Taken → +14');
  await button(page, 'Flip bit 13, unsigned comparison').tap();
  await shows(frame, '.rv-decision b', 'Fall through → +10');
  await shows(page, '[data-rv=op]', 'BLTU');
  assert.deepEqual(await page.locator('[data-rv=next]').allTextContents(), ['0x80000010', '0x80000010']);

  await button(page, 'unsigned path').tap();
  await shows(page, '[data-rv=byte]', '0x4e');
  assert.equal(await page.locator('[data-rv=we]').innerText(), '1');
  assert.equal(await page.locator('dd[data-rv=serial]').innerText(), '—');
  await button(page, 'Advance one edge').tap();
  await shows(frame, '[data-pin=uart]', 'N');
  await shows(page, 'dd[data-rv=serial]', 'N');
  await button(page, 'Run signed').tap();
  await shows(frame, '[data-pin=uart]', 'Y');
  await shows(page, 'dd[data-rv=serial]', 'Y');
}

async function gameBoy(page, frame) {
  await shows(frame, '[data-pin=frame]', '801');
  await frame.locator('canvas').focus();
  await page.keyboard.down('ArrowRight');
  try {
    await frame.locator('canvas[data-buttons="1"]').waitFor();
    await frame.getByText('801', { exact: true }).waitFor({ state: 'hidden' });
  } finally {
    await page.keyboard.up('ArrowRight');
  }
  await frame.locator('canvas[data-buttons="0"]').waitFor();
  await button(page, 'Pause').tap();
  await button(frame, 'Play').waitFor();
  await button(page, 'rewind to Level 1').tap();
  await shows(frame, '[data-pin=frame]', '801');
  await button(frame, 'Frame').tap();
  await shows(frame, '[data-pin=frame]', '802');

  await button(page, '+6').tap();
  await shows(page, '[data-total]', '338 different pixels');
  await page.getByRole('slider', { name: /Frames since restore/ }).press('ArrowRight');
  await shows(page, '[data-total]', '458 different pixels');
  assert.equal(await page.locator('[data-upper]').innerText(), '120');
  await shows(page, '[data-progress]', '31 of 31 frame pairs');

  // Capture the worker's second run independently of the article renderer.
  // Compare every pixel in all three canvases against the incoming LCDs.
  const frames = await page.evaluateHandle(() => {
    const pairs = new Map();
    const board = document.querySelector('#machine');
    function receive({ detail }) {
      pairs.set(detail.offset, detail);
      if (pairs.size === 31) board.removeEventListener('frames', receive);
    }
    board.addEventListener('frames', receive);
    return pairs;
  });
  await button(page, 'Run again').tap();
  await shows(page, '[data-progress]', '31 of 31 frame pairs');
  const totals = await frames.evaluate(pairs => {
    const panel = document.querySelector('.gb-difference');
    const slider = panel.querySelector('input');
    const pixels = name => {
      const canvas = panel.querySelector('[data-lcd="' + name + '"]');
      return new Uint32Array(canvas.getContext('2d').getImageData(0, 0, 160, 144).data.buffer);
    };
    let background;
    return Array.from({ length: 31 }, (_, offset) => {
      const { neutral, right, frame } = pairs.get(offset);
      if (frame !== 801 + offset) throw new Error('Incorrect Game Boy frame at +' + offset);
      slider.valueAsNumber = offset;
      slider.dispatchEvent(new Event('input'));
      const a = pixels('neutral'), b = pixels('right'), diff = pixels('diff');
      if (offset === 0) background = diff[0];
      const counts = [0, 0];
      for (let i = 0; i < 160 * 144; i++) {
        const changed = neutral[i] !== right[i];
        if ((a[i] !== b[i]) !== changed || (diff[i] !== background) !== changed) {
          throw new Error('Game Boy LCD mismatch at frame ' + frame + ', pixel ' + i);
        }
        if (changed) counts[i < 160 * 120 ? 0 : 1]++;
      }
      if (Number(panel.querySelector('[data-upper]').textContent) !== counts[0] ||
          Number(panel.querySelector('[data-lower]').textContent) !== counts[1]) {
        throw new Error('Incorrect region totals at frame ' + frame);
      }
      return counts;
    });
  });
  await frames.dispose();
  assert.deepEqual(totals[0], [0, 0]);
  assert.deepEqual(totals[6], [0, 338]);
  assert.deepEqual(totals[7], [120, 338]);
  await shows(frame, '[data-pin=frame]', '802');
}

async function fits(root, label) {
  const [width, content] = await root.locator('html').evaluate(async html => {
    await document.fonts.ready;
    return [html.clientWidth, html.scrollWidth];
  });
  assert.ok(content <= width + 1, label + ' scrolls horizontally (' + content + 'px in ' + width + 'px)');
}

export async function testArticles(browser, baseURL) {
  const page = await browser.newPage({
    viewport: { width: 320, height: 750 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce'
  });
  page.setDefaultTimeout(10_000);
  page.setDefaultNavigationTimeout(30_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.stack || error.message));
  try {
    for (const [slug, test] of Object.entries({ 'apple-ii': appleII, cpu8, 'mos-6502': mos6502, 'risc-v': riscV, 'game-boy': gameBoy })) {
      const url = new URL('/blog/' + slug + '/', baseURL);
      const response = await page.goto(url.href);
      assert.equal(response?.status(), 200, url.href);
      await page.locator('circt-widget').scrollIntoViewIfNeeded();
      const frame = page.frameLocator('circt-widget iframe');
      await frame.locator('#widget[aria-busy=false]').waitFor();
      assert.deepEqual(await frame.getByRole('alert').allInnerTexts(), [], slug);
      await test(page, frame);
      await fits(page, slug);
      await fits(frame, slug + ' simulator');
      assert.deepEqual(errors, [], slug + ' page errors');
    }
  } finally {
    await page.close();
  }
}
