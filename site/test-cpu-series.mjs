import assert from 'node:assert/strict';

const press = (root, name) => root.getByRole('button', { name, exact: true }).press('Enter');
const show = (root, selector, value) => root.locator(selector).and(root.getByText(value, { exact: true })).waitFor();
const pin = (root, name, value) => show(root, '[data-pin="' + name + '"]', value);
const click = (page, selector) => {
  const element = page.locator(selector).first();
  return page.viewportSize().width < 540 ? element.tap() : element.click();
};
const edit = (page, name, value) => click(page, '[data-control="' + name + '"][data-value="' + value + '"]');

const experiments = {
  async 'cpu8-alu'(page, frame) {
    await frame.getByText('Live · clock 15', { exact: true }).waitFor();
    assert.equal(await frame.getByLabel('Probe signal').inputValue(), 'alu__overflow');
    assert.equal(await frame.locator('.net-info output').innerText(), '1');
    assert.equal(await frame.locator('.waves [data-probe=active]').getAttribute('data-signal'), 'alu__overflow');
    assert.equal(await frame.getByLabel('First byte').inputValue(), '127');
    assert.equal(await frame.getByLabel('Second byte').inputValue(), '1');
    await pin(frame, 'alu__result', '$80');
    await pin(page, 'alu__overflow', '1');
    await pin(page, 'alu__cout', '0');
    await press(frame, 'One clock');
    await show(frame, '[data-register="ACC"]', '$80');
    await frame.getByText('Live · clock 16', { exact: true }).waitFor();
    await edit(page, 'lhs', 253);
    await edit(page, 'rhs', 3);
    await edit(page, 'seek', 15);
    await pin(frame, 'alu__result', '$00');
    await pin(page, 'alu__overflow', '0');
    await pin(page, 'alu__cout', '1');
    await press(page, 'First byte, bit 7');
    await pin(frame, 'alu__result', '$80');
    await pin(page, 'alu__overflow', '1');
    await page.locator('[data-alu-note]').filter({ hasText: 'Signed -128' }).waitFor();
    await edit(page, 'lhs', 127);
    await edit(page, 'rhs', 1);
    await edit(page, 'seek', 15);
    await pin(frame, 'alu__b', '$7F');
    await pin(frame, 'alu__a', '$01');
  },
  async cpu8(page, frame) {
    await edit(page, 'seek', 18);
    await pin(page, 'mem_write_en', '1');
    await show(frame, '[data-register="$0F"]', '$00');
    await pin(frame, 'result', '—');
    await press(frame, 'One clock');
    await show(frame, '[data-register="$0F"]', '$08');
    await pin(frame, 'result', '8');
    await pin(page, 'mem_write_en', '0');
  },
  async 'cpu8-display'(page, frame) {
    // The article already seeks to the write pulse on load. Exercise
    // replay after the write, so the old sample cannot satisfy the wait.
    await frame.getByText('Live · clock 25', { exact: true }).waitFor();
    await pin(page, 'mem_addr', '$0B2A');
    await show(frame, '[data-register="$0B2A"]', '$00');
    await press(frame, 'One clock');
    await frame.getByText('Live · clock 26', { exact: true }).waitFor();
    await show(frame, '[data-register="$0B2A"]', '$58');
    await edit(page, 'seek', 25);
    await frame.getByText('Live · clock 25', { exact: true }).waitFor();
    await show(frame, '[data-register="$0B2A"]', '$00');
    await press(frame, '# at (0, 0)');
    await edit(page, 'seek', 28);
    await pin(page, 'display', '$23');
    await show(frame, '[data-register="$0800"]', '$23');
    await edit(page, 'cell', 1919);
    await show(frame, '[data-register="$0F7F"]', '$23');
    const column = frame.getByRole('spinbutton', { name: 'Column' });
    await column.fill('0');
    await column.press('Enter');
    await show(frame, '[data-register="$0F30"]', '$23');
    await show(frame, '[data-register="$0F"]', '$30');
  },
  async 'mos-6502-decoder'(page, frame) {
    await pin(frame, 'mode', '6');
    await edit(page, 'seek', 7);
    await pin(frame, 'pc', '$12FF');
    await pin(page, 'ticks', '5');
    await press(frame, 'Indirect · $6C');
    await edit(page, 'seek', 7);
    await pin(frame, 'pc', '$7856');
    await pin(page, 'ticks', '7');
    await pin(page, 'mode', '9');
  },
  async 'mos-6502-fetch'(page, frame) {
    await edit(page, 'seek', 2);
    await pin(frame, 'operand', '$0000');
    await pin(frame, 'load', '0/0');
    await pin(frame, 'addr', '$8001');
    await edit(page, 'seek', 3);
    await pin(frame, 'operand', '$00FF');
    await pin(frame, 'load', '1/0');
    await pin(frame, 'addr', '$8001');
    await edit(page, 'seek', 4);
    await pin(frame, 'operand', '$12FF');
    await pin(frame, 'load', '0/1');
    await press(frame, '$12FE');
    await pin(frame, 'operand', '$12FE');
  },
  async 'mos-6502'(page, frame) {
    await press(frame, 'Absolute · $4C');
    await page.locator('[data-mos-bypass]').waitFor();
    await edit(page, 'example', 255);
    await page.locator('[data-mos-bypass]').waitFor({ state: 'hidden' });
    await pin(frame, 'pc', '$7856');
  },
  async 'apple-ii-bus'(page, frame) {
    await edit(page, 'address', 1279);
    await pin(page, 'x', '$FF');
    await pin(page, 'addr', '$04FF');
    await press(page, 'Advance one store');
    await pin(page, 'x', '$00');
    await pin(page, 'baseHigh', '$05');
    await pin(frame, 'addr', '$0500');
    await edit(page, 'byte', 193);
    await pin(page, 'ram', '$C1');
  },
  async 'apple-ii'(page, frame) {
    await click(page, '[data-a2-jump="2047"]');
    await pin(frame, 'addr', '$07FF');
    await press(page, 'watch it wrap');
    await pin(frame, 'addr', '$0400');
    await show(page, '[data-a2-result]', 'Line 1, column 1');
  },
  async 'apple-ii-keyboard'(page, frame) {
    await pin(frame, 'first', '$C1');
    await pin(frame, 'second', '···');
    await edit(page, 'seek', 2);
    await pin(frame, 'second', '$41');
    await press(frame, 'B');
    await pin(page, 'first', '$C2');
    await edit(page, 'seek', 2);
    await pin(page, 'second', '$42');
    await edit(page, 'key', 30);
    await pin(frame, 'key', '$1E');
    await frame.getByRole('button', { name: /After BIT \$C010/ }).press('Enter');
    await pin(page, 'second', '$32');
  }
};

async function testAtWidth(browser, baseURL, width) {
  const page = await browser.newPage({
    viewport: { width, height: 840 }, hasTouch: width < 540, isMobile: width < 540, reducedMotion: 'reduce'
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(10_000);
  try {
    for (const [slug, exercise] of Object.entries(experiments)) {
      const response = await page.goto(new URL('/blog/' + slug + '/', baseURL).href);
      assert.equal(response?.status(), 200, slug);
      assert.ok(await page.locator('a[href="/labs/' + slug + '/example.rb"]').count(), slug + ' exercise download');
      await page.locator('circt-widget[view=inspect]').scrollIntoViewIfNeeded();
      const frame = page.frameLocator('circt-widget iframe');
      await frame.locator('#widget[aria-busy=false]').waitFor();
      assert.deepEqual(await frame.getByRole('alert').allInnerTexts(), [], slug);
      await exercise(page, frame);
      for (const root of [page, frame]) {
        const extra = await root.locator('html').evaluate(async html => {
          await document.fonts.ready;
          return html.scrollWidth - html.clientWidth;
        });
        assert.ok(extra <= 1, slug + ' overflows by ' + extra + 'px');
      }
      assert.deepEqual(errors, [], slug);
    }
  } finally {
    await page.close();
  }
}

export async function testCpuSeries(browser, baseURL) {
  for (const width of [320, 1360]) await testAtWidth(browser, baseURL, width);
}
