import assert from 'node:assert/strict';

const press = (root, name) => root.getByRole('button', { name, exact: true }).press('Enter');
const activate = async (page, selector) => {
  const button = page.locator(selector).first();
  // A new sample can resize the iframe on the next animation frame.
  await button.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  await button.scrollIntoViewIfNeeded();
  return page.viewportSize().width < 540 ? button.tap() : button.click();
};
const edit = (page, name, value) => activate(page, `button[data-control="${name}"][data-value="${value}"]`);
const show = (root, selector, value) => root.locator(selector).and(root.getByText(value, { exact: true })).first().waitFor();
const pin = (root, name, value) => show(root, '[data-pin="' + name + '"]', value);

const experiments = {
  async 'game-boy-cpu'(page, board) {
    await show(board, '[data-gb=hl]', '$8000');
    await edit(page, 'seek', 1);
    await show(board, '[data-gb=dot]', 'Dot 1');
    await pin(page, 'debug_ir', '$00');
    await press(board, '+1 dot');
    await pin(page, 'debug_ir', '$21');
    await pin(page, 'pc', '$0000');
    await press(board, '+1 dot');
    await pin(page, 'pc', '$0001');
    await edit(page, 'seek', 569);
    await show(board, '[data-gb=cart]', '$0100 → $18');
    await press(board, '+4 dots');
    await show(board, '[data-gb=cart]', '$0101 → $FE');
  },
  async 'game-boy-joypad'(page, board) {
    await activate(page, '[data-select="16"]');
    await show(page, '[data-hex]', '$DF');
    await activate(page, '[data-bit="4"]');
    await show(page, '[data-hex]', '$DE');
    // The mask selects actions in the diagram. The STOP firmware samples
    // both rows, so the physical Right + A switches reach the board.
    await activate(page, '[data-gb-replay]');
    await show(page, '[data-wake-check]', 'Pass at dot 176. Joystick $EE, PC $000A, A $5A.');
    await activate(page, '[data-bit="4"]');
    await activate(page, '[data-bit="0"]');
    await activate(page, '[data-gb-replay]');
    await show(page, '[data-wake-check]', 'Pass at dot 176. Joystick $FF, PC $0008, A $FF.');
    await edit(page, 'seek', 168);
    await pin(page, 'ticks', '168');
    await pin(page, 'pc', '$0008');
    await press(board, 'Hold Right');
    await pin(page, 'joystick', '$FE');
    await edit(page, 'dots', 8);
    await pin(page, 'debug_acc', '$5A');
    await pin(page, 'pc', '$000A');
    await edit(page, 'wake', 0);
    await pin(page, 'debug_acc', '$FF');
    await edit(page, 'wake', 1);
    await pin(page, 'debug_acc', '$5A');
  },
  async 'game-boy-lcd'(page, board) {
    const checkRow = async (expected, measured) => {
      await page.locator('[data-planes="measured"]').filter({ hasText: measured }).waitFor();
      assert.equal(await page.locator('[data-planes="shade"]').textContent(), expected);
      assert.equal((await board.locator('[data-shade]').allTextContents()).join(''), measured);
    };
    await pin(board, 'frame', '1');
    await checkRow('23232323', '23232323');
    await edit(page, 'seek', 537);
    // Both the initial frame and dot 537 read Idle. Wait for the iframe
    // to finish the seek before stepping the clock inside it.
    await show(board, '[data-gb=dot]', 'Dot 537');
    await show(board, '[data-gb=shade]', 'Idle');
    await checkRow('23232323', '00000000');
    await press(board, '+1 dot');
    await show(board, '[data-gb=dot]', 'Dot 538');
    await show(board, '[data-gb=shade]', 'Shade 2');
    await checkRow('23232323', '20000000');
    await press(board, '+1 dot');
    await show(board, '[data-gb=dot]', 'Dot 539');
    await show(board, '[data-gb=shade]', 'Shade 3');
    await checkRow('23232323', '23000000');
    await edit(page, 'seek', 697);
    await show(board, '[data-gb=dot]', 'Dot 697');
    await pin(page, 'lcd_mode', '0');
    await pin(page, 'lcd_clkena', '1');
    await edit(page, 'tile', 170);
    await pin(page, 'tileByte', '$AA');
    await edit(page, 'palette', 228);
    await pin(page, 'bgpByte', '$E4');
    await checkRow('30303030', '30303030');
    await press(page, 'Toggle tile bit 7');
    await checkRow('00303030', '00303030');
    await press(board, 'Reset');
    await pin(page, 'tileByte', '$55');
    await edit(page, 'dots', 70224);
    await pin(board, 'frame', '2');
  },
  async 'game-boy'(page, board) {
    await edit(page, 'trial', 0);
    await pin(page, 'changed', '88');
    await edit(page, 'trial', 1);
    await pin(page, 'changed', '426');
    await pin(board, 'frame', '802');
    await press(page, 'rewind to Level 1');
    await pin(page, 'changed', '0');
  },
  async 'risc-v-registers'(page, core) {
    await show(core, '[data-rv=writeback]', 'x10 ← 0xffffffff');
    await show(core, '[data-register=x10]', '00000000');
    await press(page, 'Toggle immediate bit 11');
    await show(core, '[data-rv=writeback]', 'x10 ← 0x000007ff');
    await show(page, '[data-reg=lhs]', '2047');
    assert.equal(await page.locator('.rv-sign-grid [data-high]').count(), 11);
    await press(core, 'Step');
    await show(core, '[data-register=x10]', '000007ff');
    await edit(page, 'lhs', -2048);
    await show(core, '[data-register=x10]', 'fffff800');
    await show(page, '[data-reg=stored]', '0xfffff800');
    assert.equal(await page.locator('.rv-sign-grid [data-high]').count(), 21);
    await edit(page, 'seek', 7);
    await show(core, '[data-rv=writeback]', 'Discard write to x0');
  },
  async 'risc-v'(page, core) {
    await edit(page, 'store', 0);
    await show(page, '[data-rv=byte]', '0x59');
    await press(core, 'Step');
    await pin(core, 'uart', 'Y');
    await edit(page, 'example', 1);
    await show(page, 'dd[data-rv=serial]', 'N');
    await show(page, '[data-rv=op]', 'BLTU');
  },
  async 'risc-v-pipeline'(page) {
    await edit(page, 'example', 0);
    await pin(page, 'forward_a', '1');
    await edit(page, 'example', 1);
    await pin(page, 'forward_a', '2');
    await edit(page, 'example', 2);
    await pin(page, 'stall', '1');
    await pin(page, 'flush_if_id', '0');
    await pin(page, 'flush_id_ex', '1');
    await edit(page, 'example', 3);
    await pin(page, 'stall', '0');
    await pin(page, 'flush_if_id', '1');
    await edit(page, 'example', 4);
    await pin(page, 'forward_a', '0');
    await pin(page, 'flush_id_ex', '0');
  },
  async 'risc-v-xv6'(page, core) {
    await show(core, '[data-rv=mode]', 'Machine · Bare');
    await edit(page, 'mapping', 1);
    await show(core, '[data-rv=mode]', 'Supervisor · Sv32');
    await show(core, '[data-rv=virtual]', '0x00001000');
    await show(core, '[data-rv=physical]', '0x10000000');
    await show(core, '[data-rv=pte0]', '0x04000007');
    await press(core, 'Step');
    await pin(core, 'uart', 'Y');
    await edit(page, 'mapping', 2);
    await show(core, '[data-rv=pte0]', '0x04000003');
    await pin(page, 'data_page_fault', '1');
    await pin(page, 'data_we', '0');
    await show(page, '[data-store=cause]', '15');
    await press(page, 'Step');
    await show(core, '[data-rv=status]', 'Reached trap vector');
    await pin(core, 'uart', '–');
    await page.locator('a[href="/simulator/?runner=riscv"]').first().waitFor();
  }
};

export async function testSystemsSeries(browser, baseURL, { width = 320, series = '' } = {}) {
  const page = await browser.newPage({
    viewport: { width, height: 780 }, hasTouch: width < 540, isMobile: width < 540, reducedMotion: 'reduce'
  });
  const errors = [];
  page.setDefaultTimeout(12_000);
  page.setDefaultNavigationTimeout(30_000);
  page.on('pageerror', error => errors.push(error.message));
  try {
    for (const [slug, exercise] of Object.entries(experiments)) {
      if (!slug.startsWith(series)) continue;
      const response = await page.goto(new URL('/blog/' + slug + '/', baseURL).href);
      assert.equal(response?.status(), 200, slug);
      await page.locator('circt-widget#machine[view=inspect]').scrollIntoViewIfNeeded();
      const frame = page.frameLocator('circt-widget#machine iframe');
      await frame.locator('#widget[aria-busy=false]').waitFor();
      assert.deepEqual(await frame.getByRole('alert').allInnerTexts(), [], slug);
      await exercise(page, frame);
      const path = '/labs/' + slug + '/example.rb';
      assert.ok(await page.locator('a[href="' + path + '"]').count(), slug + ' download');
      const lab = await page.evaluate(async path => {
        const response = await fetch(path);
        return { status: response.status, text: await response.text() };
      }, path);
      assert.equal(lab.status, 200, path);
      assert.match(lab.text, /require 'circt\/examples\/(riscv|gameboy)'/, path);
      for (const root of [page, frame]) {
        const extra = await root.locator('html').evaluate(async html => {
          await document.fonts.ready;
          return html.scrollWidth - html.clientWidth;
        });
        assert.ok(extra <= 1, slug + ' overflows by ' + extra + 'px');
      }
      assert.deepEqual(errors, [], slug);
    }
  } finally { await page.close(); }
}
