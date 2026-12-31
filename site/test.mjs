import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { bookURL, pageURL, readBooks, text } from './books.mjs';
import { checkGuideRedirects, checkLinks } from './test-links.mjs';
import { testSearch } from './test-search.mjs';
import { docsProject } from './docs.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const web = resolve(process.env.CIRCT_WEB || '../circt-workspace/packages/circt-web');
const { chromium } = createRequire(resolve(web, 'package.json'))('playwright');
const remote = process.env.SITE_URL;
const { app, base } = remote ? { base: new URL(remote).origin } : await serve();
const browser = await chromium.launch();
const books = await readBooks();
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
  await page.getByRole('heading', { name: 'Hardware design for developers and agents', exact: true }).waitFor();
  assert.deepEqual(await page.locator('.section-bar .cap').allTextContents(), [
    '01 / Toolchain', '02 / Simulation', '03 / System simulation', '04 / Books'
  ]);
  assert.equal(await page.locator('#embed, [data-embed-config], a[href="/#embed"]').count(), 0);
  assert.equal(await page.getByRole('link', { name: 'Embedding', exact: true }).getAttribute('href'), '/docs/tools/embedding');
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

  await page.getByRole('link', { name: 'Agent instructions', exact: true }).click();
  await page.waitForURL(base + '/docs/tools/coding-agents');
  await page.getByRole('heading', { name: 'Agent instructions', level: 1 }).waitFor();
  await fits(page);
  await page.close();
}

async function copiedEmbed() {
  const page = await open('/docs/tools/embedding');
  assert.equal(await page.locator('[data-embed-config]').count(), 1);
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
  await fits(page);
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
  await phone.locator('#navigation a[href="/books/"]').tap();
  await phone.waitForURL(base + '/books/');
  await fits(phone);
  assert.equal(await phone.locator('.series-links a').count(), books.length);
  // Bookmarks to the former homepage exercise should open the shared guide.
  await phone.goto(base + '/#agent', { waitUntil: 'commit' });
  await phone.waitForURL(base + '/docs/tools/coding-agents');
  await phone.getByRole('heading', { name: 'Agent instructions', level: 1 }).waitFor();
  await fits(phone);
  for (const hash of ['embed', 'code']) {
    await phone.goto(base + '/#' + hash, { waitUntil: 'commit' });
    await phone.waitForURL(base + '/docs/tools/embedding#configure-an-embed');
    await phone.locator('[data-embed-config] #pick-code').waitFor();
    await fits(phone);
  }
  await phone.close();
  const page = await open('/#counter', 320, 565);
  await page.locator('#tab-counter[aria-selected=true]').waitFor();
  await page.locator('#counter [data-action=step]').tap();
  await pin(widget(page, 'counter'), 'count', '10');
  await fits(page);
  await page.close();

  const shelf = await open('/books/', 1320, 1010);
  await screenshot(shelf, 'books');
  const filter = shelf.locator('[data-book-search]');
  const found = slug => shelf.locator('a.story[href="/books/' + slug + '/"]');
  await filter.fill('  PaRKing ');
  await shelf.getByText('No chapters match this search.').waitFor();
  assert.equal(await shelf.locator('.journal-group:visible').count(), 0);
  // A section title opens the part that has the chapter.
  await filter.fill('cpu8  FLIP');
  await shelf.getByText('No chapters match this search.').waitFor();
  await filter.fill('famous mistake');
  await found('mos-6502/pointers-and-a-famous-mistake').waitFor();
  assert.equal(await shelf.locator('a.story:visible').count(), 1);
  await filter.fill('Keeping your place');
  await found('digital-logic/boxes-full-of-instructions').waitFor();
  await filter.fill('');
  assert.equal(await shelf.locator('a.story:visible').count(), 0);
  assert.equal(await shelf.locator('.book-part:visible').count(), books.reduce((n, book) => n + book.parts.length, 0));
  await shelf.close();
}

// Read each book as a visitor would, on a phone, a tablet and a desktop.
async function read(book, size) {
  const [width, height] = size;
  const page = await open(bookURL(book), width, height);
  const label = path => path + ' at ' + width;
  assert.equal(await page.locator('h1').innerText(), book.title);
  assert.equal(await page.locator('.series-body a.story').count(), book.pages.length);
  await fits(page);
  await screenshot(page, book.slug + '-' + width);
  await page.getByRole('link', { name: 'Start reading' }).click();
  // Go through the whole book with the links at the end of each page.
  const chapters = book.pages.filter(item => item.kind !== 'appendix');
  for (const [i, item] of chapters.entries()) {
    const path = pageURL(book, item);
    await page.waitForURL(base + path);
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('h1').innerText(), text(item.title), label(path));
    assert.equal(await page.locator('.book-menu a[aria-current=page]').getAttribute('href'), path);
    assert.equal(await page.locator('.essay-toc nav a').count(), item.sections.length > 1 ? item.sections.length : 0, label(path));
    const broken = await page.evaluate(async () => {
      const images = [...document.querySelectorAll('.essay-body img')];
      for (const image of images) image.loading = 'eager';
      await Promise.allSettled(images.map(image => image.decode()));
      // Text drawn in the site's font has to stay inside its drawing.
      const loose = [...document.querySelectorAll('.drawing svg')].flatMap(svg => {
        const frame = svg.parentElement.getBoundingClientRect(), all = svg.getBoundingClientRect();
        return [...svg.querySelectorAll('text')].filter(el => {
          const box = el.getBoundingClientRect();
          return box.left < all.left - 14 || box.right > all.right + 14 || box.top < frame.top || box.bottom > frame.bottom;
        }).map(el => el.textContent);
      });
      return [...images.filter(image => !image.naturalWidth).map(image => image.src), ...loose];
    });
    assert.deepEqual(broken, [], label(path));
    await fits(page);
    if (i === 1) await screenshot(page, book.slug + '-chapter-' + width);
    await page.locator('.next-story > a').click();
  }
  const next = books[book.number];
  await page.waitForURL(base + (next ? bookURL(next) : '/docs/'));
  if (width === 390) for (const item of book.pages.filter(item => item.kind === 'appendix')) {
    await page.goto(base + pageURL(book, item));
    await fits(page);
  }
  await page.close();
}

async function reading() {
  const sizes = [[390, 844], [820, 1100], [1360, 950]];
  await Promise.all(books.map((book, i) => read(book, sizes[i % 3])));
  // A listing is copied without its line numbers, and an answer leads to its exercise.
  const page = await open('/books/digital-logic/the-first-circuit/', 1600, 1000);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const listing = page.locator('.source-excerpt').first();
  await listing.locator('[data-copy-text]').click();
  await listing.getByText('Copied', { exact: true }).waitFor();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^class Accept < CIRCT::Component\n  input :valid\n/);
  await page.locator('.essay-toc nav a').last().click();
  await page.locator('.essay-toc a[aria-current=location]').filter({ hasText: 'Exercises' }).waitFor();
  await page.locator('.answers a').click();
  await page.waitForURL(/\/answers-to-selected-exercises\/#./);
  await page.locator('.exercise-ref').filter({ hasText: /^3\.1$/ }).click();
  await page.waitForURL(base + '/books/digital-logic/the-first-circuit/#ex-3-1');
  await page.close();
  // Links to the articles that the books replaced still lead somewhere.
  const moved = JSON.parse(await readFile('site/moved.json', 'utf8'));
  const visitor = await browser.newPage({ javaScriptEnabled: false });
  for (const [old, target] of Object.entries(moved)) {
    await visitor.goto(base + old, { waitUntil: 'commit' });
    await visitor.waitForURL(base + target, { waitUntil: 'commit' });
  }
  await visitor.close();
}

async function guides() {
  const guide = await open('/docs/installation/getting-started', 390, 850);
  const launch = guide.getByRole('button', { name:'Open live circuit' }).first();
  assert.equal(await guide.locator('circt-widget').count(), 0);
  await launch.click();
  await ready(guide, 'gates');
  await guide.getByRole('button', { name: 'Close circuit' }).click();
  assert.equal(await guide.locator('circt-widget').count(), 0);
  // Check an old bookmark with the normal scripts enabled, including the
  // interactive machine and the exact source text readers copy from Quartz.
  await guide.goto(base + '/examples/counter.html', { waitUntil: 'commit' });
  await guide.waitForURL(base + '/docs/components/sequential-logic#counter-rollover-and-load-priority');
  const sample = guide.locator('article [data-lab="counter"]');
  await sample.getByRole('button', { name: 'Open live circuit' }).click();
  await ready(guide, 'counter');
  await sample.getByRole('button', { name: 'Close circuit' }).click();
  if (!remote) {
    const source = await readFile(resolve(docsProject(web), 'docs/public/components/sequential-logic.md'), 'utf8');
    const example = source.split('## Counter rollover and load priority')[1].match(/```ruby\n([\s\S]*?)\n```/)[1];
    await guide.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
    await guide.locator('#counter-rollover-and-load-priority ~ figure').getByRole('button', { name: 'Copy source' }).first().click();
    assert.equal(await guide.evaluate(() => navigator.clipboard.readText()), example);
  }
  await guide.close();

  // Follow the CPU8 guide without expanding the embedded simulator.
  const timing = await open('/docs/showcase/8bit-cpu', 1280, 900);
  await timing.locator('article [data-lab="cpu"]').first().getByRole('button', { name: 'Open live circuit' }).click();
  const cpu = await ready(timing, 'cpu');
  await checkSplitView(cpu);
  await cpu.getByRole('button', { name: 'Edit probes' }).click();
  await cpu.getByRole('checkbox', { name: 'alu__result', exact: true }).check();
  await cpu.getByRole('button', { name: 'Apply' }).click();
  await cpu.getByLabel('Probe signal').selectOption('mem_addr');
  const inspection = cpu.locator('.inspection');
  await inspection.getByRole('textbox').fill('15');
  await inspection.getByRole('button', { name: 'Run until' }).click();
  await inspection.getByText('Live · clock 18', { exact: true }).waitFor();
  const wire = pin => cpu.locator('.schematic g[data-signal="' + pin + '"]');
  assert.equal(await wire('mem_write_en').getAttribute('data-level'), '1');
  assert.match(await wire('mem_data_out').locator('title').textContent(), /= 0x08$/);
  await wire('alu__result').click();
  const lane = inspection.locator('.waves [data-signal=alu__result][data-probe=active]');
  await lane.locator('[data-tick="15"]').click();
  assert.match(await wire('alu__result').locator('title').textContent(), /= 0x08$/);
  assert.match(await wire('acc_out').locator('title').textContent(), /= 0x03$/);
  await lane.locator('[data-tick="16"]').click();
  assert.match(await wire('acc_out').locator('title').textContent(), /= 0x08$/);
  await fits(timing);
  await timing.close();

  const page = await open('/docs/tools/embedding');
  await page.locator('.embed-pins input[name=a]').fill('255');
  await page.locator('#pick-view').selectOption('compact');
  await page.locator('#pick-view').selectOption('inspect');
  assert.equal(await page.locator('.embed-pins input[name=a]').inputValue(), '255');
  await page.getByRole('button', { name:'Preview circuit' }).click();
  // A preview below the viewport would pause until the reader scrolls to it.
  const alu = widget(page, 'alu');
  await alu.locator('.waves').waitFor();
  assert.ok(await alu.owner().evaluate(el => el.getBoundingClientRect().top < innerHeight - 200));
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
  await page.locator('#pick-code').selectOption('cpu');
  await page.locator('#pick-preset').selectOption('wrap');
  await page.locator('#pick-checkpoint').selectOption('write');
  await page.locator('.embed-pins input[name=immediate]').fill('256');
  assert.ok(await page.locator('#copy-code').isDisabled());
  await page.locator('.embed-pins input[name=immediate]').fill('255');
  await page.locator('#code-sample').filter({ hasText: 'checkpoint=write' }).waitFor();
  const example = page.frameLocator('.embed-preview iframe');
  await example.locator('[data-ticks="7"]').waitFor();
  assert.equal(await example.getByLabel('Immediate', { exact: true }).inputValue(), '0xFF');
  await page.locator('#pick-format').selectOption('element');
  assert.match(await page.locator('#code-sample').innerText(), /checkpoint="write".*inputs="immediate=255"/);
  await page.locator('.embed-pins select[name=program]').selectOption('1');
  assert.ok(!await page.locator('.embed-pins input[name=immediate]').isVisible());
  await page.locator('.embed-pins select[name=glyph]').selectOption('88');
  assert.match(await page.locator('#code-sample').innerText(), /inputs="program=1,glyph=88"/);
  await page.locator('.reset-pins').click();
  assert.doesNotMatch(await page.locator('#code-sample').innerText(), /inputs=/);
  await page.locator('#pick-format').selectOption('iframe');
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
    const guide = await readFile(resolve(docsProject(web), 'docs/public/tools/embedding.md'), 'utf8');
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
      ['/books/cpu8/the-first-processor/#exercises', 'books/cpu8/the-first-processor/index.html'],
      ['/docs/tools/embedding', 'docs/tools/embedding.html'],
      ['/simulator/?runner=apple2&view=editor', 'simulator/index.html']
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
  await page.locator('#executionState').getByText('Paused', { exact: true }).waitFor();
  await page.locator('#cycleCount').getByText('0', { exact: true }).waitFor();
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

  // Check the Pages prefix and service worker without injecting isolation
  // headers. The terminal runs Ruby while Editor keeps its assembly buffer.
  const editor = await open('/simulator/?runner=apple2&view=editor', 1280, 880);
  const source = editor.getByRole('textbox', { name: 'Assembly source' });
  await source.waitFor();
  const draft = (await source.inputValue()).replace('HELLO, CIRCT!', 'HELLO, RUBY!');
  assert.ok(draft.includes('HELLO, RUBY!'));
  await source.fill(draft);
  await editor.locator('#programBuild').click();
  await editor.locator('#programLoad:enabled').waitFor();
  assert.equal(await editor.evaluate(() => crossOriginIsolated), true);
  await editor.getByRole('button', { name: 'Show terminal' }).click();
  await editor.locator('#terminalOutput').click();
  await editor.keyboard.type('mirb 6 * 7');
  await editor.keyboard.press('Enter');
  await editor.waitForFunction(() => document.getElementById('terminalOutput').dataset.terminalText?.includes('=> 42'),
    undefined, { timeout: 60000 });
  assert.equal(await source.inputValue(), draft);
  await screenshot(editor, 'editor-and-terminal');
  await editor.close();

  // The book on RISC-V links to the runner that boots xv6.
  const volume = await open('/books/risc-v-linux/');
  const board = await open(await volume.locator('.actions').getByRole('link', { name: 'Simulator' }).getAttribute('href'));
  await volume.close();
  await board.getByRole('button', { name: 'Show settings' }).click();
  await board.locator('#simStatus').filter({ hasText: 'Cycle 0' }).waitFor({ timeout: 45000 });
  for (const [selector, value] of [['#runnerSelect','riscv'], ['#backendSelect','compiler']]) {
    assert.equal(await board.inputValue(selector), value);
  }
  await board.getByRole('button', { name: 'Hide settings' }).click();
  await board.getByRole('tab', { name: 'System', exact: true }).click();
  await board.getByRole('heading', { name: 'xv6 console', exact: true }).waitFor();
  await board.locator('#runBtn').click();
  await board.locator('#apple2TextScreen').filter({ hasText: 'xv6 kernel is booting' }).waitFor({ timeout: 60000 });
  await board.close();

  // Follow the SPARC guide link all the way to both guest completion flags.
  const sparc = await open('/docs/showcase/sparc64');
  const triangleLink = sparc.getByRole('link', { name: 'Run the Sierpiński triangle' });
  const trianglePath = await triangleLink.getAttribute('href');
  assert.equal(trianglePath, '/simulator/?runner=sparc64&demo=triangle');
  await sparc.close();
  const triangle = await open(trianglePath);
  const frame = triangle.locator('#sparcDisplay .sp-board[data-status=passed]');
  await frame.waitFor({ timeout: 120000 });
  assert.equal(await triangle.inputValue('#runnerSelect'), 'sparc64');
  assert.equal((await triangle.innerText('#cycleCount')).replace(/,/g, ''), '94039');
  assert.deepEqual(await frame.locator('.sp-core strong').allTextContents(), ['64/64', '64/64']);
  assert.equal(await triangle.innerText('.map-node[data-block=bus] span'), '22859 ACK');
  await screenshot(triangle, 'sparc-triangle');
  await triangle.close();

  // The full BIOS takes about 12.7 million system clocks to reach the DOS
  // banner. Check the running board early, then allow time for POST.
  for (const [runner, demo] of [['ao486', 'dos'], ['ao486_cpu', 'dos-cpu']]) {
    const pc = await open('/simulator/?runner=' + runner + '&demo=' + demo);
    const fullBoard = runner === 'ao486';
    await pc.locator('#ioTab.active[data-runner="' + runner + '"] .map-node').first().waitFor({ timeout: 45000 });
    assert.equal(await pc.inputValue('#runnerSelect'), runner);
    assert.equal(await pc.inputValue('#runSpeed'), 'max');
    assert.equal(await pc.locator('dialog[open] input[type=file]').count(), 0);
    if (fullBoard) {
      await pc.waitForFunction(() => Number(document.getElementById('ddrTransfers')?.textContent) > 0,
        null, { timeout: 45000 });
      assert.equal(await pc.locator('#systemMap .device[data-count]').count(), 18);
    }
    await pc.waitForFunction(() => document.querySelector('#apple2TextScreen')?.textContent.includes('Starting MS-DOS'),
      null, { timeout: fullBoard ? 600000 : 90000 });
    if (fullBoard) {
      assert.ok(Number(await pc.textContent('#dmaBytes')) > 0);
      for (const id of ['ao486', 'cache', 'ddr', 'iobus', 'floppy', 'dma', 'pic', 'vga']) {
        assert.ok(Number(await pc.locator('.device[data-block="' + id + '"]').getAttribute('data-count')) > 0, id);
      }
    }
    await pc.close();
  }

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
  await checkGuideRedirects(browser, base);
  await home();
  console.log('Cutaway, workflow, live circuits, tabs and clipboard passed.');
  await external(await copiedEmbed());
  console.log('All twelve widgets responded to commands from a second origin.');
  await navigation();
  console.log('Mobile navigation and the shelf of books passed.');
  await reading();
  console.log('All', books.reduce((n, book) => n + book.pages.length, 0), 'pages of the books and the former addresses passed.');
  await guides();
  console.log('Documentation labs and embed configurations passed.');
  await testSearch(browser, base, books);
  console.log('Documentation search, previews and navigation passed.');
  await simulator();
  console.log('Simulator traced Apple II reset, executed Ruby, started xv6, completed the dual-core SPARC triangle, booted both MS-DOS demos and restored Game Boy Level 1.');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  app?.closeAllConnections();
  app?.close();
}
