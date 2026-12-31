import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { bookURL, chapters } from './books.mjs';

async function handheld(page, screenshot) {
  const game = page.frameLocator('#handheld iframe');
  const frame = number => game.locator('[data-pin=frame]').getByText(String(number), { exact: true });
  const control = name => game.locator('[data-action="' + name + '"]');
  const screen = game.locator('canvas');
  await game.locator('.cutaway .pcb').waitFor();
  await screen.waitFor();
  await frame(801).waitFor();
  await game.getByRole('main', { name: 'Game Boy cutaway' }).waitFor();
  await screenshot(page, 'desktop');

  await control('step').press('Enter');
  await frame(802).waitFor();
  await control('layers').click();
  await game.locator('.cutaway[data-assembled]').waitFor();
  await frame(802).waitFor();
  await control('layers').click();
  await game.locator('.cutaway:not([data-assembled])').waitFor();
  await control('reset').click();
  await frame(801).waitFor();

  await control('run').click();
  await control('run').getByText('Pause', { exact: true }).waitFor();
  await frame(801).waitFor({ state: 'hidden' });
  await screen.focus();
  await page.keyboard.down('ArrowRight');
  await game.locator('[data-key=right][data-held]').waitFor();
  await game.locator('.pin-rail a').getByText('$FE', { exact: true }).waitFor();
  await page.keyboard.up('ArrowRight');
  await game.locator('.pin-rail a').getByText('$FF', { exact: true }).waitFor();
  await control('run').click();
  await control('run').getByText('Play', { exact: true }).waitFor();
  await control('reset').click();
  await frame(801).waitFor();

  await page.getByRole('link', { name: 'Look inside this Game Boy' }).click();
  const inspector = page.frameLocator('#example iframe');
  await inspector.locator('[data-pin=frame]').getByText('801', { exact: true }).waitFor();
  await inspector.getByRole('button', { name: '+1 dot', exact: true }).click();
  await inspector.getByLabel('Signal inspector').getByText('dot 57332729', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Close inspector' }).click();
  await page.locator('#example iframe').waitFor({ state: 'detached' });
  await frame(801).waitFor();
}

async function adder(page) {
  const bench = page.locator('#circuit');
  const total = n => bench.locator('#adder-total').getByText(String(n), { exact: true }).waitFor();
  await total(132);
  await bench.getByRole('button', { name: 'Input A, bit 0', exact: true }).press('Enter');
  await total(131);
  await bench.getByRole('button', { name: 'Unsigned carry 255 + 1' }).click();
  await total(0);
  await bench.locator('#adder-carry.lit').waitFor();
  await bench.locator('#adder-overflow:not(.lit)').waitFor();
  await bench.getByRole('button', { name: 'Signed overflow 127 + 1' }).click();
  await total(128);
  await bench.locator('#adder-overflow.lit').waitFor();
  await bench.locator('#adder-carry:not(.lit)').waitFor();
  await bench.getByRole('button', { name: 'View source' }).click();
  await bench.getByRole('dialog').getByText('RippleCarryAdder', { exact: true }).waitFor();
  await page.keyboard.press('Escape');

  // One vector per edit, even when several decimal digits are typed.
  const a = bench.getByLabel('Input A, decimal');
  await a.focus();
  await a.pressSequentially('254');
  await total(255);
  await a.press('Escape');
  await total(128);
  await a.fill('300');
  await a.press('Enter');
  assert.equal(await a.inputValue(), '127');
  await bench.locator('#circuit-tab-simulation').press('ArrowRight');
  const wave = bench.locator('#circuit-view-waveforms');
  await wave.locator('[data-stage="word"][aria-pressed=true]').waitFor();
  await wave.getByLabel('Input A, decimal').fill('7');
  await wave.getByLabel('Input A, decimal').press('Enter');
  await wave.locator('.number-line strong').getByText('8', { exact: true }).waitFor();
  const cursor = wave.locator('.wave-columns [aria-pressed=true]');
  await cursor.press('ArrowLeft');
  assert.equal(await wave.locator('.number-line strong').innerText(), '128');
  await cursor.press('End');
  assert.equal(await wave.locator('.number-line strong').innerText(), '8');

  await bench.locator('#circuit-tab-waveforms').press('ArrowRight');
  const schematic = bench.locator('#circuit-view-schematic');
  await schematic.locator('[data-stage="3"]').click();
  await schematic.locator('.probe-art [data-pick="2"]').press('Enter');
  await schematic.locator('.pin-name[aria-pressed=true]').filter({ hasText: 'Cin' }).waitFor();
  await schematic.getByText('Cin = 1', { exact: true }).waitFor();
  await bench.locator('#adder-source').click();
  await bench.getByRole('dialog').getByText('FullAdder', { exact: true }).waitFor();
  await page
    .context()
    .grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(page.url()).origin });
  await bench.getByRole('button', { name: 'Copy source' }).click();
  await bench.getByText('Copied', { exact: true }).waitFor();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /class FullAdder < Component/);
  await page.keyboard.press('Escape');
  await bench.locator('#adder-test').click();
  await bench.getByText('65,536 / 65,536 passed', { exact: true }).waitFor();
  await bench.locator('#circuit-tab-schematic').press('Home');
  await bench.locator('#adder-reset').click();
  await total(132);
  await bench.locator('[data-digit="7"]').click();
  await schematic.getByText('Sum[7] = 1', { exact: true }).waitFor();
  await bench.locator('#circuit-tab-simulation').click();
}

const runners = [
  ['cpu8', 'cpu', 'mandelbrot', 'mem_data_out', 3661518, 'clock', 11],
  ['mos-6502', 'mos6502', null, 'data', 153400023, 'clock', 32],
  ['game-boy', 'gameboy', null, 'lcd_data_gb', 57365261, 'dot', 32],
  ['risc-v', 'riscv_linux', 'linux', 'data_wdata', 348141, 'clock', 32]
];

async function systems(page) {
  const lab = page.locator('#system');
  const view = key => lab.locator('#system-tab-' + key);
  const time = () =>
    lab
      .locator('.lab-clock')
      .innerText()
      .then(text => Number(text.replace(/\D/g, '')));
  for (const [key, runner, demo, signal, tick, unit, length] of runners) {
    await lab.locator('#board-' + key).click();
    await lab.locator('.pin-name[aria-pressed=true]').filter({ hasText: signal }).waitFor();
    assert.equal(await time(), tick);
    const path = new URL(await lab.locator('.open-lab').getAttribute('href'), page.url());
    assert.equal(path.pathname, '/simulator/');
    assert.equal(path.searchParams.get('runner'), runner);
    assert.equal(path.searchParams.get('demo'), demo);
    await view('waveforms').click();
    await lab.getByRole('button', { name: 'Next ' + unit, exact: true }).click();
    assert.equal(await time(), tick + 1);
    await view('schematic').click();
    assert.equal(await time(), tick + 1);
    assert.match(await lab.locator('.open-lab').getAttribute('href'), /view=schematic/);
    const diagram = lab.locator('.probe-art'),
      chart = lab.locator('.wave-host');
    const left = await diagram.boundingBox(),
      right = await chart.boundingBox();
    assert.ok(left.x + left.width <= right.x + 1);
    await diagram.locator('[data-pick="1"]').press('Space');
    await chart.locator('[data-pick="1"][aria-pressed=true]').waitFor();
    await chart.locator('.wave-columns [aria-pressed=true]').press('ArrowLeft');
    assert.equal(await time(), tick);
    await chart.locator('[data-pick="2"]').click();
    const pin = diagram.locator('[data-pick="2"][aria-pressed=true]');
    assert.equal(
      await pin.getAttribute('aria-label'),
      await chart.locator('[data-pick="2"]').getAttribute('aria-label')
    );
    const [download] = await Promise.all([page.waitForEvent('download'), lab.getByLabel('Save CSV').click()]);
    const csv = (await readFile(await download.path(), 'utf8')).trim().split(/\r?\n/);
    assert.equal(csv.length, length + 1);
    assert.equal(csv[0].split(',')[3], signal);
    assert.equal(csv[0].split(',')[0], unit);
    assert.deepEqual(
      csv.slice(1).map(line => Number(line.split(',')[0])),
      Array.from({ length }, (_, i) => tick - Math.floor(length / 2) + i)
    );
    await view('simulation').click();
    if (key === 'risc-v') {
      await lab.getByLabel('Load checkpoint').selectOption({ label: 'Shell output' });
      assert.match(await lab.locator('.boot-text').innerText(), /echo 42\s+42/);
    } else {
      await lab.locator('[data-act=next]').click();
      assert.ok((await time()) > tick);
    }
    await lab.locator('[data-act=reset]').click();
    assert.equal(await time(), tick);
  }
  await lab.locator('#board-risc-v').press('Home');
  await lab.locator('#board-cpu8[aria-selected=true]').waitFor();
  await lab.locator('#play-recording').click();
  await lab.locator('.lab-status.active').waitFor();
  await lab.locator('#play-recording').click();
  await lab.locator('.lab-status:not(.active)').waitFor();
  // Pausing and stepping must preserve the partial display.
  const cells = () =>
    lab
      .locator('#text-display text')
      .allTextContents()
      .then(rows => rows.join('').length);
  assert.equal(await cells(), Number(await lab.locator('#event-position').inputValue()) + 1);
  await lab.getByLabel('Load checkpoint').selectOption({ label: 'Row 6' });
  assert.equal(await cells(), 480);
  await lab.locator('[data-act=reset]').click();
  assert.equal(await cells(), 1920);
}

export async function checkHomepage(page, books, screenshot) {
  await page.getByRole('heading', { name: 'Hardware design for developers and agents', exact: true }).waitFor();
  assert.deepEqual(
    await page.locator('main section > .inner > :is(.adder-intro,.lab-intro,.book-bound) h2').allTextContents(),
    ['Circuit simulation', 'System simulation', 'Digital logic books']
  );
  assert.equal(await page.locator('#embed, [data-embed-config], a[href="/#embed"]').count(), 0);
  assert.equal(
    await page.getByRole('link', { name: 'Embedding', exact: true }).getAttribute('href'),
    '/docs/tools/embedding'
  );
  assert.equal(await page.locator('circt-widget:not(#handheld)').count(), 0);
  await handheld(page, screenshot);
  await adder(page);
  await systems(page);

  for (const book of books) {
    await page.locator('[data-vol="' + book.slug + '"]').click();
    assert.match(
      await page.locator('#book-volume-number').innerText(),
      new RegExp(chapters(book).length + ' chapters', 'i')
    );
    assert.equal(
      await page.getByRole('link', { name: 'Open book', exact: true }).getAttribute('href'),
      bookURL(book)
    );
    const button = page.getByRole('button', { name: 'Try a program', exact: true });
    await button.click();
    assert.equal(await page.locator('#program-about').innerText(), await button.getAttribute('data-about'));
    const frame = page.frameLocator('#program iframe');
    await frame.locator('.program [data-input=seek]').waitFor();
    assert.equal(
      await frame.getByLabel('Jump to checkpoint').inputValue(),
      await button.getAttribute('data-checkpoint')
    );
    await page.locator('#close-reading').click();
    assert.equal(await page.locator('#program iframe').count(), 0);
  }
}
