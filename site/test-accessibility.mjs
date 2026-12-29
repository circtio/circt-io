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
