import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { articles } from './articles.mjs';
import { testCpuSeries } from './test-cpu-series.mjs';
import { testSystemsSeries } from './test-systems-series.mjs';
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
  const simulator = path.startsWith('/simulator/');
  const result = await page.goto(base + path, { waitUntil: simulator ? 'commit' : 'load' });
  assert.equal(result?.status(), 200, path);
  // A new Pages visitor loads a second document once the service worker
  // can supply isolation headers. Read fonts from the initialized board.
  if (simulator) await page.locator('#runnerSelect:enabled').waitFor({ state: 'attached', timeout: 45000 });
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function screenshot(page, name) {
  const dir = process.env.CIRCT_SCREENSHOTS;
  if (dir) await page.screenshot({ path: resolve(dir, name + '.png'), animations: 'disabled' });
}

const widget = (page, demo) => page.frameLocator('circt-widget:not([view=cutaway])[demo="' + demo + '"] iframe');
async function ready(page, demo) {
  await page.locator('circt-widget:not([view=cutaway])[demo="' + demo + '"]').scrollIntoViewIfNeeded();
  const frame = widget(page, demo);
  await frame.locator('#widget article').waitFor();
  return frame;
}

const pin = (frame, name, value) => frame.locator('[data-pin="' + name + '"]')
  .and(frame.getByText(value, { exact: true })).waitFor();

async function checkSplitView(widget) {
  // Expanding a dialog resizes the host first. The iframe's media query
  // then moves the schematic, detaching its old node. Read both panels
  // in one layout pass inside the frame after that move.
  const frame = await (await widget.owner().elementHandle()).contentFrame();
  const layout = await frame.waitForFunction(() => {
    if (innerWidth < 790) return false;
    const left = document.querySelector('.schematic')?.getBoundingClientRect();
    const right = document.querySelector('.waves')?.getBoundingClientRect();
    if (!left?.width || !left.height || !right?.width || !right.height) return false;
    return { end: left.right, start: right.left };
  });
  const { end, start } = await layout.jsonValue();
  assert.ok(end <= start + 1, 'Desktop schematic and waveform should be side by side');
}

async function fits(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(overflow <= 1, page.url() + ' overflows by ' + overflow + 'px');
}

async function home() {
  const page = await open('/');
  const instrument = page.frameLocator('#handheld iframe');
  await instrument.locator('canvas').waitFor();
  await pin(instrument, 'frame', '801');
  await screenshot(page, 'desktop');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
  await page.getByRole('button', { name: 'Copy Ruby SDK install command' }).click();
  await page.locator('.install span').getByText('Copied', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'gem install circt --pre');
  await instrument.locator('[data-action=step]').press('Enter');
  await pin(instrument, 'frame', '802');
  await instrument.locator('[data-action=layers]').click();
  await instrument.locator('[data-assembled]').waitFor();
  await instrument.locator('[data-action=reset]').click();
  await pin(instrument, 'frame', '801');
  for (const stage of ['test','inspect','export','design']) {
    await page.locator('#tab-' + stage).click();
    await page.locator('[data-stage=' + stage + '] pre').waitFor();
  }
  await page.locator('[data-stage=design] [data-copy-text]').click();
  await page.locator('[data-stage=design]').getByText('Copied', { exact: true }).waitFor();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /class HalfAdder/);
  const agent = page.locator('#agent');
  await agent.scrollIntoViewIfNeeded();
  await agent.locator('[data-verification=fail]').waitFor();
  assert.deepEqual(await agent.locator('[data-check=fail] td').allTextContents(), ['1','1','10','11','FAIL']);
  await agent.locator('[data-patch]').click();
  await agent.locator('[data-verification=pass]').waitFor();
  assert.equal(await agent.locator('[data-check=pass]').count(), 4);
  assert.equal(await agent.locator('[data-operator]').innerText(), '^');
  await agent.locator('[data-patch]').click();
  await agent.locator('[data-verification=fail]').waitFor();
  await agent.locator('[data-rerun]').click();
  await agent.locator('[data-verification=fail]').waitFor();
  await agent.locator('[data-copy-text]').click();
  await agent.getByText('Copied', { exact: true }).waitFor();
  assert.ok((await page.evaluate(() => navigator.clipboard.readText())).includes('ruby adder-lab/check.rb'));
  await page.locator('#tab-adder').click();
  const adder = await ready(page, 'adder');
  await pin(adder, 'sum', '0');
  await fits(page);
  const probe = adder.locator('button[data-output="sum"]');
  await probe.press('Enter');
  await adder.locator('[data-gate=xor][data-probe=output]').waitFor();
  await adder.locator('.readout').filter({ hasText: '1 XOR 1 = 0' }).waitFor();
  await adder.locator('button[data-pin=b]').click();
  await adder.locator('.readout').filter({ hasText: '0 XOR 1 = 1' }).waitFor();
  await pin(adder, 'sum', '1');
  await screenshot(page, 'probe');
  await probe.click();

  await page.locator('#tab-gates').click();
  const gates = await ready(page, 'gates');
  await page.locator('[data-value=xor][aria-pressed=true]').waitFor();
  const pickGate = gates.getByLabel('Probe signal');
  await pickGate.selectOption('nor_out');
  await page.locator('[data-value=nor][aria-pressed=true][data-level="0"]').waitFor();
  await pickGate.selectOption('xor_out');
  await gates.locator('.waves [data-signal=xor_out] [data-tick="3"]').click();
  await page.locator('[data-value=xor][aria-pressed=true][data-level="0"]').waitFor();
  await pickGate.selectOption('a');
  assert.equal(await page.locator('[data-value=xor]').getAttribute('aria-pressed'), 'true');
  await gates.getByRole('button', { name: 'Live', exact: true }).click();
  await page.locator('[data-value=xor][aria-pressed=true][data-level="1"]').waitFor();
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
  await page.locator('#counter [data-until=count]').click();
  await counter.getByText('Live · clock 16', { exact:true }).waitFor();
  await pin(counter, 'count', '0');
  await page.locator('#tab-cpu').click();
  const cpu = await ready(page, 'cpu');
  await cpu.getByText('Live · clock 7', { exact:true }).waitFor();
  const graph = cpu.getByRole('region', { name: 'Schematic' });
  assert.equal(await graph.locator('[data-probe=active]').getAttribute('data-signal'), 'mem_write_en');
  assert.equal(await graph.locator('[data-signal=mem_write_en]').getAttribute('data-level'), '1');
  assert.equal(await cpu.locator('.waves [data-probe=active] [data-tick]').count(), 8);
  await checkSplitView(cpu);
  await page.locator('#cpu [data-until=mem_addr]').click();
  await cpu.getByText('Live · clock 18', { exact:true }).waitFor();
  assert.equal(await cpu.locator('.inspect-value output').innerText(), '0x000F');
  await graph.locator('[data-signal=mem_write_en]').click();
  const write = cpu.locator('.waves [data-signal=mem_write_en][data-probe=active]');
  await write.locator('[data-tick="17"]').click();
  assert.equal(await graph.getAttribute('data-tick'), '17');
  assert.equal(await graph.locator('[data-signal=mem_write_en]').getAttribute('data-level'), '0');
  await write.locator('[data-tick="18"]').click();
  assert.equal(await graph.locator('[data-signal=mem_write_en]').getAttribute('data-level'), '1');
  await page.locator('#cpu [data-control=lhs]').click();
  await cpu.getByText('#$FD', { exact: true }).waitFor();
  assert.equal(await cpu.getByLabel('First byte').inputValue(), '253');
  for (let i = 0; i < 6; i++) await cpu.locator('[data-action=step]').click();
  await pin(cpu, 'result', '0');
  await page.goBack();
  await page.locator('#tab-counter[aria-selected=true]').waitFor();

  await page.locator('#tab-gameboy').click();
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
  assert.equal(await picker.locator('option').count(), 12);
  await picker.selectOption('counter');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
  await page.locator('#copy-code').click();
  await page.getByText('Embed code copied', { exact: true }).waitFor();
  const snippet = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(snippet, /src="https:\/\/circt\.io\/embed\/v1\/embed\.js"/);
  assert.match(snippet, /<circt-widget demo="counter" view="inspect">/);
  await page.locator('#pick-view').selectOption('compact');
  assert.match(await page.locator('#code-sample').innerText(), /<circt-widget demo="counter">/);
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
      ['register', 'q', 42], ['alu', 'result', 0, ['a', 255]],
      ['ram', 'dout', 65], ['pipeline', 'stall', 1, ['example', 2]],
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
  await phone.frameLocator('#handheld iframe').locator('.pcb').waitFor();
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

async function foundations() {
  for (const width of [320, 1360]) {
    for (const [slug, demo] of [['gates','gates'], ['full-adder','adder'], ['counter','counter']]) {
      const page = await open('/blog/' + slug + '/', width, 920);
      const frame = await ready(page, demo);
      if (slug === 'gates') {
        await frame.locator('.waves [data-signal=xor_out] [data-tick="3"]').click();
        await pin(page, 'b', '1');
        await pin(page, 'xor_out', '0');
        await frame.getByRole('button', { name: 'Live', exact: true }).click();
        await pin(page, 'b', '0');
        await page.locator('[data-control=b]').first().click();
        await pin(page, 'xor_out', '0');
        await page.locator('[data-value=or]').click();
        await pin(frame, 'or_out', '1');
        await frame.locator('.inspection [data-signal=or_out]').first().waitFor();
        await page.locator('[data-value=not]').click();
        await page.locator('[data-control=b][data-value="0"]').click();
        await pin(page, 'not_out', '0');
        await page.locator('[data-control=b][data-value="1"]').last().click();
        await pin(page, 'not_out', '0');
        await page.locator('[data-control=a][data-value="0"]').click();
        await pin(page, 'not_out', '1');
      } else if (slug === 'full-adder') {
        await frame.locator('.waves [data-signal=cout] [data-tick="4"]').click();
        await pin(page, 'cout', '0');
        await pin(page, 'carry_in_bit', '0');
        await frame.getByRole('button', { name: 'Live', exact: true }).click();
        await pin(page, 'cout', '1');
        await page.locator('[data-value=generate_bit]').click();
        await frame.locator('[data-signal=generate_bit][data-probe=output]').first().waitFor();
        await page.locator('[data-control=b][data-value="1"]').click();
        await pin(frame, 'sum', '1');
      } else {
        for (let i=0; i<7; i++) await frame.locator('[data-action=step]').click();
        await pin(page,'count','0');
        await frame.getByRole('slider', { name: 'Inspect sampled history' }).press('ArrowLeft');
        await pin(frame,'count','15');
        await pin(page,'count','0');
        await frame.locator('.inspect-value').filter({ hasText: 'History' }).waitFor();
        await frame.getByRole('button', { name: 'Mark', exact:true }).click();
        const cursor = frame.getByRole('slider', { name: 'Inspect sampled history' });
        await cursor.press('ArrowRight');
        await frame.locator('.inspect-value output').getByText('15 @ 15 → 0').waitFor();
        await cursor.press('ArrowLeft');
        await frame.locator('[data-action=step]').click();
        await pin(page,'count','1');
        await pin(page,'ticks','17');
        await frame.getByRole('button', { name: 'Live', exact:true }).click();
        await pin(frame,'count','1');
      }
      await page.locator('#lab .agent-task summary').click();
      const prompt = page.locator('#lab .agent-task code');
      await prompt.waitFor();
      assert.ok((await prompt.innerText()).includes('/labs/' + slug + '/example.rb'));
      await page.locator('#lab .lab-source summary').click();
      await page.locator('#lab code .line').first().waitFor();
      await fits(page);
      await page.close();
    }
  }
}

async function guides() {
  const guide = await open('/docs/installation/getting-started', 390, 850);
  const launch = guide.getByRole('button', { name:'Open live circuit' }).first();
  assert.equal(await guide.locator('circt-widget').count(), 0);
  await launch.click();
  await ready(guide, 'gates');
  await guide.getByRole('button', { name: 'Close circuit' }).click();
  assert.equal(await guide.locator('circt-widget').count(), 0);
  await guide.close();
  const page = await open('/docs/tools/embedding');
  await page.locator('.embed-pins input[name=a]').fill('255');
  await page.locator('#pick-view').selectOption('compact');
  await page.locator('#pick-view').selectOption('inspect');
  assert.equal(await page.locator('.embed-pins input[name=a]').inputValue(), '255');
  await page.getByRole('button', { name:'Preview circuit' }).click();
  const alu = await ready(page, 'alu');
  await pin(alu, 'cout', '1');
  await alu.getByRole('button', { name: 'Edit probes' }).click();
  await alu.getByRole('checkbox', { name: 'negative' }).check();
  await alu.getByRole('button', { name: 'Apply' }).click();
  await alu.locator('.schematic [data-signal=negative]').click();
  await page.locator('#code-sample').filter({ hasText: 'probe="negative"' }).waitFor();
  assert.match(await page.locator('#code-sample').innerText(), /probes="a,b,result,cout,overflow,negative"/);
  assert.equal(await alu.locator('.waves [data-probe=active]').getAttribute('data-signal'), 'negative');
  const expand = page.locator('[data-embed-config]').getByRole('button', { name: 'Expand circuit' });
  await expand.press('Enter');
  await page.getByRole('button', { name: 'Restore inline view' }).waitFor();
  await checkSplitView(alu);
  await alu.getByLabel('Probe signal').press('Escape');
  await expand.waitFor();
  await page.waitForFunction(() => document.activeElement?.classList.contains('docs-circuit-expand'));
  assert.equal(await alu.getByLabel('Probe signal').inputValue(), 'negative');
  await page.locator('#pick-format').selectOption('iframe');
  await page.locator('#code-sample').filter({ hasText: 'view=inspect' }).waitFor();
  const iframe = page.frameLocator('.embed-preview iframe');
  await iframe.locator('.schematic [data-signal=negative][data-probe=active]').waitFor();
  await iframe.locator('.schematic [data-signal=overflow]').click();
  await page.locator('#code-sample').filter({ hasText: 'probe=overflow' }).waitFor();
  await page.locator('#pick-code').selectOption('gameboy');
  assert.doesNotMatch(await page.locator('#code-sample').innerText(), /negative|overflow/);
  await page.locator('#pick-preset').selectOption('stop');
  await page.locator('.embed-preview iframe[src*="preset=stop"]').waitFor();
  await page.frameLocator('.embed-preview iframe').locator('[data-action=step]').filter({ hasText:'+8 dots' }).waitFor();
  await page.locator('#pick-view').selectOption('cutaway');
  await page.frameLocator('.embed-preview iframe').locator('.cutaway .pcb').waitFor();
  if (!remote) {
    const lab = page.locator('[data-lab=counter]');
    await lab.getByRole('button', { name: 'Open live circuit' }).click();
    const counter = lab.frameLocator('iframe');
    const step = counter.locator('[data-action=step]');
    for (let edge = 10; edge <= 16; edge++) await step.press('Enter');
    await counter.locator('.inspect-value').getByText('Live · clock 16').waitFor();
    const [csv] = await Promise.all([
      page.waitForEvent('download'),
      counter.getByRole('button', { name: 'Download trace as CSV' }).click()
    ]);
    assert.equal(csv.suggestedFilename(), 'circt-counter-trace.csv');
    const guide = await readFile('quartz/content/docs/tools/embedding.md', 'utf8');
    const checker = guide.match(/```ruby\n(require 'csv'[\s\S]*?)\n```/)[1];
    const checked = execFileSync('ruby', ['--disable-gems', '-e', checker, await csv.path()], { encoding: 'utf8' });
    assert.equal(checked.trim(), 'Checked 17 samples.');
  }
  await fits(page);
  await page.close();
}

// The default Pages address can redirect a secure request to HTTP on
// the custom domain. Test the real generated HTML without hitting DNS.
async function secureLinks() {
  const page = await browser.newPage();
  try {
    for (const [path, file] of [
      ['/#cpu', 'index.html'],
      ['/blog/cpu8-alu/#machine', 'blog/cpu8-alu/index.html'],
      ['/docs/tools/embedding', 'docs/tools/embedding.html'],
      ['/simulator/?example=half-adder', 'simulator/index.html']
    ]) {
      const html = await readFile('_site/' + file, 'utf8');
      await page.route('**/*', route => {
        if (!route.request().isNavigationRequest()) return route.abort();
        return route.fulfill({ contentType: 'text/html', body: route.request().url().startsWith('http:') ? html : 'Secure' });
      });
      await page.goto('http://circt.io' + path, { waitUntil: 'commit' });
      await page.waitForURL('https://circt.io' + path, { timeout: 5000 });
      assert.equal(await page.locator('body').innerText(), 'Secure');
      await page.unrouteAll({ behavior: 'wait' });
    }
  } finally { await page.close(); }
}

async function simulator() {
  const page = await open('/simulator/');
  await page.locator('#simStatus').filter({ hasText: 'Cycle 0' }).waitFor();
  assert.equal(await page.locator('#runnerSelect').inputValue(), 'apple2');
  await page.getByRole('tab', { name: 'Schematic' }).click();
  const search = page.getByLabel('Find a signal or module', { exact: true });
  await search.fill('pc_debug', { timeout: 60000 });
  await search.press('Enter');
  const pin = page.locator('.schematic-probe [data-value]');
  await pin.getByText('0x0000', { exact: true }).waitFor();
  await page.locator('.schematic-actions [data-trace]').click();
  await page.locator('.schematic-actions [aria-pressed=true]').waitFor();
  await page.locator('#stepBtn').click();
  await page.locator('#cycleCount').getByText('1', { exact: true }).waitFor();
  await pin.getByText('0xFFFD', { exact: true }).waitFor();
  await screenshot(page, 'simulator');
  await page.getByRole('tab', { name: 'Waveforms' }).click();
  await page.locator('#vcdTab.active').waitFor();
  await fits(page);
  await page.close();

  // Serve the exact exercise under the Pages prefix, without injected
  // isolation headers. The service worker must enable the Ruby runtime.
  const editor = await open('/simulator/?example=half-adder', 1280, 880);
  const source = editor.locator('#exerciseSource');
  const results = editor.locator('#editorVerification');
  await results.locator('[data-summary]').getByText('3 of 4 passed', { exact: true }).waitFor({ timeout: 60000 });
  assert.equal(await editor.evaluate(() => crossOriginIsolated), true);
  const design = await readFile('labs/agent/half_adder.rb', 'utf8');
  assert.equal(await source.inputValue(), design);
  await source.fill(design.replace('a | b', 'a ^ b'));
  await editor.locator('#exerciseRun').click();
  await results.locator('[data-summary]').getByText('4 of 4 passed', { exact: true }).waitFor({ timeout: 30000 });
  await screenshot(editor, 'ruby-editor');
  await editor.close();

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
  if (!remote) {
    await checkLinks(browser, web);
    await secureLinks();
  }
  const snippet = await home();
  console.log('Cutaway, workflow, live circuits, tabs and clipboard passed.');
  await external(snippet);
  console.log('All twelve widgets responded to commands from a second origin.');
  await navigation();
  await testArticles(browser, base);
  console.log('Mobile navigation, deep links and original article interactions passed.');
  await foundations();
  await guides();
  await testCpuSeries(browser, base);
  await testSystemsSeries(browser, base);
  await testSystemsSeries(browser, base, { width: 1360 });
  console.log('All', articles.length, 'chapters, documentation labs and embed configurations passed.');
  await testSearch(browser, base);
  console.log('Documentation search, previews and article navigation passed.');
  await simulator();
  console.log('Full simulator traced the Apple II reset vector, executed Ruby and restored Game Boy Level 1.');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  app?.closeAllConnections();
  app?.close();
}
