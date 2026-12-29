import assert from 'node:assert/strict';
import { articles, series, seriesURL, articleURL } from './articles.mjs';

async function fits(root, label) {
  const overflow = await root.locator('body').evaluate(body =>
    body.ownerDocument.documentElement.scrollWidth - body.ownerDocument.defaultView.innerWidth);
  assert.ok(overflow <= 1, label + ' overflows by ' + overflow + 'px');
}

// Compare the numbers in the manuscript with the worker trace. Moving a
// cursor may change the prose, but it must never move the live assertions.
async function checkReadings(unit, history, label) {
  const mos = await unit.getAttribute('demo') === 'mos6502';
  for (const index of [0, -1]) {
    const values = await unit.evaluate((el, i) => new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('No cursor response in ' + location.pathname)), 10000);
      function inspect({ detail }) {
        if (i < 0 ? !detail.live : detail.live || detail.index !== i) return;
        clearTimeout(timeout);
        el.removeEventListener('inspect', inspect);
        const outputs = document.querySelectorAll('.essay-body output[data-target=machine]');
        resolve([...outputs].map(o => [o.dataset.pin, o.hasAttribute('data-history'), o.dataset.format, o.textContent]));
      }
      el.addEventListener('inspect', inspect);
      el.control('cursor', i);
    }), index);
    assert.ok(values.some(([, follows]) => follows), label);
    const beforeBus = mos && history.at(index).ticks === 0;
    if (mos) assert.equal(await unit.page().locator('[data-before-transfer]').isVisible(), beforeBus, label);
    for (const [pin, follows, format, text] of values) {
      const row = history.at(follows ? index : -1);
      const expected = pin === 'ticks' ? row.ticks : row.pins[pin];
      if (beforeBus && ['addr', 'data', 'data_out', 'loadLo', 'loadHi', 'rw', 'sync', 'state'].includes(pin)) {
        assert.equal(expected, undefined);
        assert.equal(text, '—', label + ' must not invent an initial ' + pin);
        continue;
      }
      assert.ok(Number.isFinite(expected), label + ' missing ' + pin);
      const hex = format === 'hex';
      assert.equal(hex ? parseInt(text.replace(/^\$/, ''), 16) : Number(text),
        hex ? expected >>> 0 : expected, label + ' ' + pin + ' at ' + row.ticks);
    }
  }
}

// Navigate the real artifact, including the public URLs when SITE_URL is set.
// Compare worker events, the visible readings and the checked-in catalog.
async function diagram(page, group) {
  const graph = page.locator('.architecture');
  assert.equal(await graph.locator('.map-target').count(), group.blocks.length);
  for (const { id, label, chapter } of group.blocks) {
    const el = graph.locator('.map-target[data-part="' + id + '"]');
    await el.press('Enter');
    assert.equal(new URL(page.url()).hash, '#block-' + id);
    const info = graph.locator('[data-info]:visible');
    assert.equal(await info.locator('h3').innerText(), label);
    assert.equal(await info.locator('.map-references a').first().getAttribute('href'), '/blog/' + chapter + '/');
    assert.match(await info.locator('.map-source').getAttribute('href'), /\/blob\/[0-9a-f]{40}\/.+\.rb/);
    assert.equal(await graph.locator('[data-block][data-active]').getAttribute('data-block'), id);
    assert.equal(await graph.locator('g[data-from][data-direction]').count(),
      group.links.filter(([from, to]) => from === id || to === id).length);
    const next = info.locator('[data-part]').first();
    const peer = await next.getAttribute('data-part');
    await next.click();
    assert.equal(new URL(page.url()).hash, '#block-' + peer);
    assert.equal(await graph.locator('[data-info]:visible').getAttribute('data-info'), peer);
  }
  await fits(page, group.id);
}

async function chapter(page, article, program, width) {
  const { slug, title, number, total, series: id } = article;
  const point = program.checkpoints.find(p => p.id === article.checkpoint);
  const label = slug + ' at ' + width;
  assert.equal(await page.locator('h1').innerText(), title);
  assert.equal(await page.locator('.book-menu ol a').count(), total);
  const menu = page.locator('.book-menu details');
  if (width < 1140) {
    assert.ok(!await menu.evaluate(n => n.open));
    await menu.locator('summary').press('Enter');
  }
  assert.equal(await menu.locator('[aria-current]').getAttribute('href'), articleURL(article));
  if (width < 1140) await menu.locator('summary').press('Escape');
  const chapterList = page.locator('.essay-toc details');
  if (!await chapterList.evaluate(n => n.open)) await chapterList.locator('summary').press('Enter');
  assert.ok(await chapterList.locator('a').count() >= 3, label);
  await page.locator('.essay-meta [href="#machine"]').click();
  const unit = page.locator('#machine');
  const frame = unit.frameLocator('iframe');
  const live = tick => frame.locator('.program[data-ticks="' + tick + '"]').waitFor();
  const checks = page.locator('.checkpoint-checks');
  const passed = () => checks.locator('[role=status][data-result=pass]').waitFor();
  // The last experiment may already be on the chapter's opening clock.
  // Waiting on the clock or an existing pass badge can race a queued
  // restore. Subscribe before sending each command and await a new sample.
  async function drive(trigger) {
    await unit.evaluate(el => {
      el.nextSample = null;
      el.addEventListener('sample', e => { el.nextSample = e.detail; }, { once: true });
    });
    await trigger();
    await page.waitForFunction(() => document.getElementById('machine').nextSample);
    return unit.evaluate(el => el.nextSample);
  }
  async function restore() {
    const result = await drive(() => checks.locator('[data-action=restore]').click());
    assert.equal(result.ticks, point.tick, label + ' restore clock');
    for (const input of program.inputs) {
      assert.equal(result.pins[input.name], point.inputs?.[input.name] ?? input.value,
        label + ' restore ' + input.name);
    }
    await live(point.tick);
    await passed();
  }
  await live(point.tick);
  await passed();
  assert.equal(await frame.locator('.program').getAttribute('data-program'), id);
  assert.equal(await frame.getByLabel('Jump to checkpoint').inputValue(), point.id);
  for (const probe of point.probes) {
    assert.ok(await frame.locator('.schematic [data-signal="' + probe + '"]').count(), label + ' route ' + probe);
    assert.ok(await frame.locator('.waves [data-signal="' + probe + '"]').count(), label + ' waveform ' + probe);
  }
  if (width >= 1140) {
    const [left, right] = await Promise.all([frame.locator('.schematic').boundingBox(), frame.locator('.waves').boundingBox()]);
    assert.ok(left.x + left.width <= right.x + 1 && Math.abs(left.y - right.y) < 200, label + ' panels');
  }
  const signal = frame.getByLabel('Probe signal');
  assert.equal(await signal.inputValue(), point.probes[0]);
  await frame.locator('.schematic [data-signal="' + point.probes[1] + '"]').first().click();
  await frame.locator('.waves [data-probe=active][data-signal="' + point.probes[1] + '"]').first().waitFor();
  assert.equal(await signal.inputValue(), point.probes[1]);

  const history = await unit.evaluate(el => new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Timed out waiting for trace samples')), 10000);
    el.addEventListener('trace', ({ detail }) => {
      clearTimeout(timeout);
      resolve(detail.rows);
    }, { once: true });
    el.requestTrace();
  }));
  assert.equal(history.length, Math.min(point.tick + 1, 64), label);
  for (const [pin, expected] of Object.entries(point.expect)) {
    assert.equal(history.at(-1).pins[pin], expected, label + ' ' + pin);
  }
  assert.equal(history.at(-1).ticks, point.tick);
  for (let i = 1; i < history.length; ++i) assert.equal(history[i].ticks, history[i-1].ticks + 1);
  await checkReadings(unit, history, label);
  await passed();
  await fits(frame, label + ' widget');

  // Try a deliberately wrong live comparison. Historical inspection, tests
  // and restoring the original chapter must not silently accept that value.
  await checks.locator('summary').click();
  const row = checks.locator('[data-check]').first();
  const expected = row.locator('input');
  await expected.fill('wrong');
  await row.getByText('Invalid', { exact: true }).waitFor();
  await expected.fill(String(Number(Object.values(point.expect)[0]) + 1));
  await row.getByText('Fail', { exact: true }).waitFor();
  await checks.locator('[data-reset-checks]').click();
  await passed();
  const before = point.tick > 0;
  await frame.locator(before ? '[data-action=back]' : '[data-action=step]').click();
  await live(point.tick + (before ? -1 : 1));
  await checks.getByText('Outside checkpoint', { exact: true }).waitFor();
  await drive(() => checks.locator('[data-control=seek]').click());
  await passed();
  await restore();
  await frame.locator('.waves [data-probe=active][data-signal="' + point.probes[0] + '"]').first().waitFor();

  if (slug === 'cpu8') {
    const action = page.locator('.essay-body p button[data-target=machine]').last();
    await action.evaluate(el => el.scrollIntoView({ block: 'start' }));
    await drive(() => action.press('Enter'));
    const back = page.getByRole('button', { name: 'Return to text' });
    await back.waitFor();
    assert.ok(await back.evaluate(el => el === document.activeElement));
    await back.press('Enter');
    assert.ok(await action.evaluate(el => el === document.activeElement && el.getBoundingClientRect().top > 0));
    await restore();
  }

  if (width >= 1140) {
    await frame.getByRole('button', { name: 'Tests', exact: true }).click();
    await frame.locator('[data-suite=passed]').waitFor({ timeout: 45000 });
    assert.ok((await frame.locator('tr[data-case]').allTextContents()).some(text => text.includes(point.label)), label);
    await live(point.tick);
    await frame.getByRole('button', { name: 'Waveforms', exact: true }).click();
    // Experiments can switch to another workload before the next seek.
    // Follow the controls in the order they appear, then restore the book.
    for (const action of await page.locator('.essay-body :is(p,li,td) button[data-target=machine]').all()) {
      const command = await action.getAttribute('data-control');
      const value = await action.getAttribute('data-value');
      const inTable = await action.evaluate(el => !!el.closest('td'));
      if (inTable) {
        assert.ok((await action.getAttribute('aria-label'))?.includes(value), label + ' table control ' + value);
        const rect = await action.boundingBox();
        assert.ok(rect.width >= 24 && rect.height >= 24, label + ' small table target');
      }
      if (command === 'probe' || command === 'cursor') {
        await action.click();
        if (command === 'probe') await frame.locator('.waves [data-probe=active][data-signal="' + value + '"]').first().waitFor();
      } else {
        const sample = await drive(() => action.click());
        if (command === 'seek') await live(Number(value));
        if (program.inputs.some(i => i.name === command)) {
          assert.equal(sample.pins[command], Number(value), label + ' ' + command);
        }
      }
      if (inTable) await action.and(page.locator('[aria-current=true]')).waitFor();
    }
    await restore();
  }

  // Exercise one real edit per chapter through the same form used by a reader.
  const field = frame.locator('.stimulus [data-input]').first();
  const name = await field.getAttribute('data-input');
  const stimulus = program.inputs.find(i => i.name === name);
  const current = point.inputs?.[name] ?? stimulus.value;
  const other = stimulus.choices ? stimulus.choices.find(([n]) => n !== current)[0] :
    stimulus.min !== current ? stimulus.min : stimulus.max;
  const edited = await drive(async () => {
    if (stimulus.choices) await field.selectOption(String(other));
    else { await field.fill(String(other)); await field.press('Enter'); }
  });
  assert.equal(edited.pins[name], other, label + ' edit ' + name);
  await restore();
  assert.equal(await frame.getByRole('alert').count(), 0);

  for (const extra of await page.locator('.auxiliary circt-widget').all()) {
    await extra.scrollIntoViewIfNeeded();
    const ui = extra.frameLocator('iframe');
    await ui.locator('.waves').waitFor();
    await ui.getByRole('button', { name: 'Tests', exact: true }).click();
    await ui.locator('[data-suite=passed]').waitFor();
  }
  await page.locator('.essay-meta [href="#lab"]').click();
  await page.locator('#lab .agent-task summary').click();
  const prompt = await page.locator('#lab .agent-task code').innerText();
  assert.ok(prompt.includes('/labs/' + slug + '/example.rb') && prompt.includes(article.mutation.from), label);
  await page.locator('#lab .lab-source summary').click();
  await page.locator('#lab code .line').first().waitFor();
  if (number < total) {
    const next = articles.find(a => a.series === id && a.number === number + 1);
    assert.equal(await page.locator('.next-story > a').getAttribute('href'), articleURL(next));
  }
  await fits(page, label);
}

export async function testArticles(browser, base, widths = [1360, 320]) {
  const errors = [];
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: 930 }, reducedMotion: 'reduce', hasTouch: width < 540 });
    page.setDefaultTimeout(base.startsWith('https:') ? 30000 : 10000);
    page.on('pageerror', error => errors.push(page.url() + ' ' + error.message));
    page.on('response', r => {
      if (r.status() >= 400 && r.url().startsWith(base + '/')) errors.push(r.status() + ' ' + r.url());
    });
    try {
      const catalog = await (await page.goto(base + '/embed/v1/catalog.json')).json();
      for (const book of series) {
        const program = catalog.find(m => m.demo === book.demo).programs.find(p => p.id === book.id);
        const open = async path => {
          const result = await page.goto(base + path);
          assert.equal(result?.status(), 200, path);
          await page.evaluate(() => document.fonts.ready);
        };
        await open(seriesURL(book));
        await diagram(page, book);
        for (const article of articles.filter(a => a.series === book.id)) {
          await open(articleURL(article));
          await chapter(page, article, program, width);
          assert.deepEqual(errors, []);
        }
        console.log('Tested ' + book.name + ' architecture and ' + book.chapters.length + ' chapters at ' + width + 'px.');
      }
    } catch (error) {
      console.error('Book test failed at ' + page.url() + ', ' + width + 'px', errors);
      throw error;
    } finally {
      await page.close();
    }
  }
}
