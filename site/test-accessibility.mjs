import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { articles } from './articles.mjs';
import { serve } from './serve.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const web = resolve(process.env.CIRCT_WEB || '../circt-workspace/packages/circt-web');
const { chromium } = createRequire(resolve(web, 'package.json'))('playwright');
const axe = createRequire(resolve('quartz/package.json')).resolve('axe-core/axe.min.js');
const full = process.argv.includes('--full');
const { app, base } = process.env.SITE_URL ? { base: new URL(process.env.SITE_URL).origin } : await serve();
const browser = await chromium.launch();
const errors = [];
let checked = 0;

async function check(page, path, theme) {
  const result = await page.goto(base + path);
  assert.equal(result.status(), 200, path);
  if (path.startsWith('/embed/')) await page.locator('#widget article').waitFor();
  if (theme) assert.equal(await page.locator('html').getAttribute('saved-theme'), theme, path);
  await page.addScriptTag({ path: axe });
  await scan(page, path, theme);
}

async function scan(page, path, theme) {
  const violations = await page.evaluate(async () => {
    await document.fonts.ready;
    // Wait for Quartz to mark the current section and finish fading the
    // links. A scan during the transition can miss low-contrast text.
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    await Promise.allSettled(document.getAnimations().filter(a =>
      a.effect.getTiming().iterations !== Infinity).map(a => a.finished));
    const report = await window.axe.run({
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] },
      // Each embed is served and checked as a top-level document below.
      rules: { 'frame-tested': { enabled: false } }
    });
    return report.violations.map(({ id, nodes }) => [id, nodes[0].target, nodes[0].failureSummary]);
  });
  if (violations.length) {
    const issue = { path, width: page.viewportSize().width, theme, violations };
    errors.push(issue);
    console.error(JSON.stringify(issue));
  }
  checked++;
}

// Default views do not include the selected rows, failed assertions or
// measured test results. Run against actual CPU8 and Sv32 simulation data.
async function checkDebugger(page, demo) {
  const path = '/embed/v1/index.html?view=inspect&demo=' + demo;
  await check(page, path);
  const panel = page.locator('.inspection');
  const button = name => panel.getByRole('button', { name, exact: true });
  if (demo === 'cpu') {
    await page.getByRole('button', { name: 'Edit probes' }).click();
    await page.getByRole('checkbox', { name: 'alu__result', exact: true }).check();
    await scan(page, path + '#probes');
    await page.getByRole('button', { name: 'Apply' }).click();
    await panel.getByRole('combobox').selectOption('mem_write_en');
    const input = panel.getByRole('textbox');
    await input.fill('1');
    await button('Run until').click();
    await panel.getByText('Live · clock 7', { exact: true }).waitFor();
    await button('Mark').click();
    await input.fill('0');
    await button('Check').click();
    await panel.getByText(/FAIL .*mem_write_en/).waitFor();
  }
  await button('Trace').press('Enter');
  await panel.locator('.sample-trace [data-selected]').waitFor();
  await scan(page, path + '#trace');
  await button('Tests').press('Enter');
  await panel.locator('[data-suite=passed]').waitFor();
  await scan(page, path + '#tests');
}

// The default article snapshot has no expanded source, live assertions or
// failing comparison. Check those states on a real chapter from each book.
async function checkChapter(page, article) {
  const path = '/blog/' + article.slug + '/';
  await page.goto(base + path + '#machine');
  await page.addScriptTag({ path: axe });
  const checks = page.locator('.checkpoint-checks');
  await checks.locator('[data-result=pass]').waitFor();
  await checks.locator('summary').press('Enter');
  await checks.locator('input').first().fill('invalid');
  await checks.locator('[data-result=Invalid]').waitFor();
  await scan(page, path + '#machine');
  await checks.locator('[data-reset-checks]').press('Enter');
  await checks.locator('[data-result=pass]').waitFor();
  await page.locator('.lab-source summary').press('Enter');
  await scan(page, path + '#lab');
}

async function checkSimulator(page) {
  const path = '/simulator/';
  await page.goto(base + path, { waitUntil: 'commit' });
  await page.locator('#simStatus').filter({ hasText: 'Cycle 0' }).waitFor({ state: 'attached', timeout: 45000 });
  await page.addScriptTag({ path: axe });
  for (const theme of ['Dark', 'Light']) {
    const mobile = page.viewportSize().width < 540;
    await page.getByRole('button', { name: 'Show settings' }).click();
    await page.locator('#themeSelect').selectOption({ label: theme });
    await scan(page, path + '#controlsPanel', theme);
    if (mobile) await page.keyboard.press('Escape');
    else await page.getByRole('button', { name: 'Hide settings' }).click();
    await page.locator('#controlsPanel').waitFor({ state: 'hidden' });
    const tabs = page.getByRole('tab');
    assert.equal(await tabs.count(), 6);
    for (const tab of await tabs.all()) {
      const id = await tab.getAttribute('aria-controls');
      await tab.click();
      await page.locator('#' + id + '.active').waitFor();
      if (id === 'componentGraphTab') {
        const search = page.getByLabel('Find a signal or module', { exact: true });
        await search.fill('pc_debug', { timeout: 60000 });
        await search.press('Enter');
        await page.locator('.schematic-probe [data-value]').waitFor();
      }
      await scan(page, path + '#' + id, theme);
    }
  }
  const exercise = path + '?example=half-adder';
  await page.goto(base + exercise);
  const status = page.locator('#editorVerification [data-summary]');
  await status.getByText('3 of 4 passed', { exact: true }).waitFor({ timeout: 60000 });
  await page.addScriptTag({ path: axe });
  await scan(page, exercise + '#failed');
  const source = page.locator('#exerciseSource');
  await source.fill((await source.inputValue()).replace('a | b', 'a ^ b'));
  await page.locator('#exerciseRun').click();
  await status.getByText('4 of 4 passed', { exact: true }).waitFor({ timeout: 30000 });
  await scan(page, exercise + '#passed');
}

try {
  const guide = '/docs/installation/first-circuit';
  let docs = [guide, '/docs/components/'];
  const catalog = await (await fetch(base + '/embed/v1/catalog.json')).json();
  const examples = catalog.map(item => item.demo);
  const site = new Set([
    '/', '/blog/', '/embed/v1/index.html?demo=gameboy&view=cutaway',
    ...articles.map(a => '/blog/' + a.slug + '/'),
    ...examples.map(demo => '/embed/v1/index.html?demo=' + demo)
  ]);
  if (full) {
    for (const { demo, presets } of catalog) {
      for (const preset of ['', ...Object.keys(presets)]) {
        site.add('/embed/v1/index.html?demo=' + demo + '&view=inspect&preset=' + preset);
      }
    }
    const map = await browser.newPage();
    const xml = await (await map.goto(base + '/sitemap.xml')).text();
    const paths = await map.evaluate(text => Array.from(
      new DOMParser().parseFromString(text, 'application/xml').querySelectorAll('loc'),
      node => new URL(node.textContent).pathname
    ), xml);
    await map.close();
    docs = paths.filter(path => path.startsWith('/docs/'));
    assert.ok(docs.includes(guide));
    for (const path of paths) {
      if (path.startsWith('/blog/') || path.endsWith('.html')) site.add(path);
    }
  }

  for (const width of [390, 1360]) {
    const viewport = { viewport: { width, height: 940 }, hasTouch: width < 540 };
    for (const theme of ['light', 'dark']) {
      const page = await browser.newPage(viewport);
      await page.addInitScript(value => localStorage.setItem('theme', value), theme);
      for (const path of docs) await check(page, path, theme);
      if (width === 390 && theme === 'light') {
        await page.goto(base + guide);
        const code = page.locator('pre > code[tabindex="0"]').first();
        await code.press('ArrowRight');
        await page.waitForFunction(() => document.querySelector('pre > code[tabindex="0"]').scrollLeft > 0);
      }
      await page.close();
    }
    if (full || width === 390) {
      const page = await browser.newPage(viewport);
      for (const path of site) await check(page, path);
      await checkDebugger(page, 'cpu');
      if (full) {
        for (const article of articles.filter(a => a.number === 1)) await checkChapter(page, article);
        await checkDebugger(page, 'riscv&preset=store');
        await checkSimulator(page);
      }
      await page.close();
    }
  }
  assert.deepEqual(errors, [], 'Accessibility findings');
  console.log(checked, 'accessibility scans passed, including keyboard scrolling and both documentation themes.');
} finally {
  await browser.close();
  app?.closeAllConnections();
  app?.close();
}
