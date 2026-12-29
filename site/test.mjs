import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { articles } from './articles.mjs';
import { testArticles } from './test-articles.mjs';
import { checkLinks } from './test-links.mjs';
import { testSearch } from './test-search.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const web = resolve(process.env.CIRCT_WEB || '../circt-workspace/packages/circt-web');
const { chromium } = createRequire(resolve(web, 'package.json'))('playwright');
const remote = process.env.SITE_URL;
const { app, base } = remote ? { base: new URL(remote).origin } : await serve();
const browser = await chromium.launch();
const errors = [];

async function open(path, width = 1360, height = 950) {
  const page = await browser.newPage({
    viewport: { width, height }, reducedMotion: 'reduce', hasTouch: width < 540
  });
  page.setDefaultTimeout(remote ? 25000 : 10000);
  page.setDefaultNavigationTimeout(45000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => {
    if (r.status() >= 400 && r.url().startsWith(base + '/')) errors.push(r.status() + ' ' + r.url());
  });
  const result = await page.goto(base + path);
  assert.equal(result?.status(), 200, path);
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function screenshot(page, name) {
  const dir = process.env.CIRCT_SCREENSHOTS;
  if (dir) await page.screenshot({ path: resolve(dir, name + '.png'), animations: 'disabled' });
}

const widget = (page, demo) => page.frameLocator('circt-widget[demo="' + demo + '"] iframe');
async function ready(page, demo) {
  await page.locator('circt-widget[demo="' + demo + '"]').scrollIntoViewIfNeeded();
  const frame = widget(page, demo);
  await frame.locator('#widget article').waitFor();
  return frame;
}

const pin = (frame, name, value) => frame.locator('[data-pin="' + name + '"]')
  .and(frame.getByText(value, { exact: true })).waitFor();

async function fits(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(overflow <= 1, page.url() + ' overflows by ' + overflow + 'px');
}

async function home() {
  const page = await open('/');
  const adder = await ready(page, 'adder');
  await pin(adder, 'sum', '0');
  await fits(page);
  await screenshot(page, 'desktop');
  const probe = adder.locator('button[data-output="sum"]');
  await probe.press('Enter');
  await adder.locator('[data-gate=xor][data-probe=output]').waitFor();
  await adder.locator('.readout').filter({ hasText: '1 XOR 1 = 0' }).waitFor();
  await adder.locator('button[data-pin=b]').click();
  await adder.locator('.readout').filter({ hasText: '0 XOR 1 = 1' }).waitFor();
  await pin(adder, 'sum', '1');
  await screenshot(page, 'probe');
  await probe.click();

  const gates = await ready(page, 'gates');
  await page.locator('[data-value=xor][aria-pressed=true]').waitFor();
  await gates.locator('button[data-pin=b]').click();
  await page.locator('[data-value=xor][data-level="0"]').waitFor();
  await page.locator('[data-value=or]').click();
  await pin(gates, 'or_out', '1');
  await gates.locator('[data-gate-choice=and]').click();
  await page.locator('[data-value=and][aria-pressed=true][data-level="1"]').waitFor();
  if (process.env.CIRCT_SCREENSHOTS) {
    await page.locator('#examples').evaluate(el => el.scrollIntoView({ block: 'start' }));
    await screenshot(page, 'gates');
  }

  await page.locator('#tab-gates').press('ArrowRight');
  const counter = await ready(page, 'counter');
  await pin(counter, 'count', '9');
  await page.locator('#counter [data-action=step]').click();
  await pin(counter, 'count', '10');
  await counter.getByRole('slider').press('ArrowLeft');
  await pin(counter, 'count', '9');
  await page.locator('#tab-cpu').click();
  const cpu = await ready(page, 'cpu');
  await page.locator('#cpu [data-control=lhs]').click();
  await cpu.getByText('Load 253', { exact: true }).waitFor();
  for (let i = 0; i < 6; i++) await cpu.locator('[data-action=step]').click();
  await pin(cpu, 'result', '0');
  await page.goBack();
  await page.locator('#tab-counter[aria-selected=true]').waitFor();

  const game = await ready(page, 'gameboy');
  const frame = Number(await game.locator('[data-pin=frame]').innerText());
  await page.locator('#gameboy [data-action=run]').click();
  await game.locator('[data-action=run]').filter({ hasText: 'Pause' }).waitFor();
  await game.locator('[data-pin=frame]').and(game.getByText(String(frame), { exact: true })).waitFor({ state: 'hidden' });
  await game.locator('[data-action=run]').click();
  assert.ok(Number(await game.locator('[data-pin=frame]').innerText()) > frame);

  await page.locator('#tab-apple2').click();
  const apple = await ready(page, 'apple2');
  await apple.locator('[data-action=step]').click();
  await pin(apple, 'addr', '$0428');
  await page.locator('#tab-mos6502').click();
  const jump = await ready(page, 'mos6502');
  await page.locator('#mos6502 [data-value="254"]').click();
  await pin(jump, 'pc', '$5634');
  await page.locator('#mos6502 [data-value="255"]').click();
  await pin(jump, 'pc', '$7856');
  await page.locator('#tab-riscv').click();
  const branch = await ready(page, 'riscv');
  await page.locator('#riscv [data-value="1"]').click();
  await pin(branch, 'uart', 'N');
  await page.locator('#riscv [data-value="0"]').click();
  await pin(branch, 'uart', 'Y');

  const picker = page.locator('#pick-code');
  assert.equal(await picker.locator('option').count(), 8);
  await picker.selectOption('counter');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
  await page.locator('#copy-code').click();
  await page.getByText('Embed code copied', { exact: true }).waitFor();
  const snippet = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(snippet, /src="https:\/\/circt\.io\/embed\/v1\/embed\.js"/);
  assert.match(snippet, /<circt-widget demo="counter">/);
  // A slow clipboard response must not confirm a different selection.
  await page.evaluate(() => Object.defineProperty(navigator.clipboard, 'writeText', {
    value: () => new Promise(resolve => { window.finishCopy = resolve; })
  }));
  await page.locator('#copy-code').click();
  await picker.selectOption('gates');
  await page.evaluate(() => window.finishCopy());
  assert.equal(await page.locator('#copy-feedback').textContent(), '');
  await page.close();
  return snippet;
}

async function external(snippet) {
  // Give the copied snippet a real, different origin, without sending a
  // network request to another site or adding CORS headers to the publisher.
  const page = await browser.newPage();
  const host = createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end('<!DOCTYPE html>' + snippet.replace('https://circt.io', base));
  });
  await new Promise((ok, fail) => host.on('error', fail).listen(0, '127.0.0.1', ok));
  page.setDefaultTimeout(remote ? 25000 : 10000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('requestfailed', r => console.error('Embed request failed', r.url(), r.failure().errorText));
  try {
    await page.goto('http://127.0.0.1:' + host.address().port + '/');
    const counter = await ready(page, 'counter');
    await pin(counter, 'count', '9');
    await page.evaluate(() => document.querySelector('circt-widget').action('step'));
    await pin(counter, 'count', '10');

    // The outer page can only use the public host API to talk to the
    // other origin. Drive each model and check the sample sent back.
    const element = page.locator('circt-widget');
    await element.evaluate(el => el.addEventListener('sample', event => { el.pins = event.detail.pins; }));
    for (const [demo, signal, value, control] of [
      ['adder', 'sum', 1, ['b', 1]], ['gates', 'and_out', 1, ['b', 1]],
      ['cpu', 'acc_out', 5], ['mos6502', 'addr', 0x12ff], ['apple2', 'addr', 0x428],
      ['riscv', 'uartByte', 78, ['example', 1]], ['gameboy', 'frame', 802]
    ]) {
      await element.evaluate((el, { demo, control }) => {
        el.pins = {};
        el.setAttribute('demo', demo);
        if (control) el.control(...control);
        else el.action('step');
      }, { demo, control });
      await page.waitForFunction(({ signal, value }) =>
        document.querySelector('circt-widget').pins[signal] === value, { signal, value });
    }
  } finally {
    await page.close();
    host.closeAllConnections();
    host.close();
  }
}

async function navigation() {
  const phone = await open('/', 390, 860);
  await ready(phone, 'adder');
  await fits(phone);
  await screenshot(phone, 'mobile');
  const menu = phone.locator('.hamburger');
  await menu.press('Enter');
  await phone.keyboard.press('Tab');
  assert.equal(await phone.evaluate(() => document.activeElement.getAttribute('href')), '/#examples');
  await phone.keyboard.press('Escape');
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  assert.ok(await menu.evaluate(el => el === document.activeElement));
  await menu.tap();
  await phone.locator('#navigation a[href="/blog/"]').tap();
  await phone.waitForURL(base + '/blog/');
  await fits(phone);
  assert.equal(await phone.locator('a.story').count(), articles.length);
  await phone.close();
  const page = await open('/#counter', 320, 565);
  await page.locator('#tab-counter[aria-selected=true]').waitFor();
  await page.locator('#counter [data-action=step]').tap();
  await pin(widget(page, 'counter'), 'count', '10');
  await fits(page);
  await page.close();

  // On tablets the top of this experiment can be visible while the bus
  // address is still below the fold. Keep it in view with the prose control.
  const tablet = await open('/blog/mos-6502/', 768, 1024);
  const step = tablet.getByRole('button', { name: 'Step', exact: true });
  const jump = widget(tablet, 'mos6502');
  await jump.locator('#widget article').waitFor();
  for (const address of ['$12FF', '$1200']) {
    await step.click();
    await pin(jump, 'addr', address);
    const box = await jump.locator('[data-pin=addr]').boundingBox();
    assert.ok(box.y >= 0 && box.y + box.height <= tablet.viewportSize().height);
  }
  await tablet.close();

  const blog = await open('/blog/', 1320, 1010);
  await screenshot(blog, 'blog');
  for (const article of articles) {
    const path = '/blog/' + article.slug + '/';
    assert.equal(await blog.locator('a.story[href="' + path + '"]').count(), 1);
    if (process.env.CIRCT_SCREENSHOTS) {
      const post = await open(path, 1200, 1150);
      await ready(post, article.demo);
      await post.evaluate(() => scrollTo(0, 0));
      await screenshot(post, article.slug);
      await post.close();
    }
  }
  await blog.close();
}

async function simulator() {
  const page = await open('/simulator/');
  await page.locator('#simStatus').filter({ hasText: 'Cycle 0' }).waitFor();
  assert.equal(await page.locator('#runnerSelect').inputValue(), 'apple2');
  await page.locator('#stepBtn').click();
  await page.locator('#simStatus').filter({ hasText: /Cycle [1-9]/ }).waitFor();
  await screenshot(page, 'simulator');
  await page.close();

  // The Game Boy links in the workspace and developer guides bypass the
  // default runner. Exercise that path under the real /simulator/ prefix.
  const handheld = await open('/simulator/?runner=gameboy', 1440, 984);
  const panel = handheld.locator('rhdl-gameboy');
  await panel.getByRole('button', { name: 'Pause', exact: true }).waitFor();
  assert.equal(await panel.locator('h2').innerText(), 'Prince of Persia');
  assert.equal(await handheld.inputValue('#backendSelect'), 'verilator');
  assert.equal(await panel.locator('select').inputValue(), 'menu');
  await panel.locator('select').selectOption('level1');
  await handheld.locator('#resetBtn').click();
  await panel.getByRole('button', { name: 'Resume', exact: true }).waitFor();
  await panel.getByText('Frame 801', { exact: true }).waitFor();
  await screenshot(handheld, 'simulator-gameboy');
  await handheld.close();
}

try {
  if (!remote) await checkLinks(browser, web);
  const snippet = await home();
  console.log('All eight demos, gate probes, live Ruby outputs, tabs and clipboard passed.');
  await external(snippet);
  console.log('All eight widgets responded to commands from a second origin.');
  await navigation();
  await testArticles(browser, base);
  console.log('Mobile navigation, deep links and five interactive articles passed.');
  await testSearch(browser, base);
  console.log('Documentation search, previews and article navigation passed.');
  await simulator();
  console.log('Full simulator stepped the Apple II and restored Game Boy Level 1.');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  app?.closeAllConnections();
  app?.close();
}
