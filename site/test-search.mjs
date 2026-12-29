import assert from 'node:assert/strict';
import { articles, series } from './articles.mjs';
import { referencePages } from './reference.mjs';

export async function testSearch(browser, baseURL) {
  const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  // Only the local Quartz scripts, pages and index are needed for search.
  await page.route('**/*', route => new URL(route.request().url()).origin === baseURL
    ? route.continue() : route.abort());
  try {
    const docs = '/docs/installation/getting-started';
    await page.goto(baseURL + docs);
    await page.locator('.results-container').waitFor({ state: 'attached' });
    assert.equal(await page.getByRole('main').count(), 1);
    const toc = page.locator('.toc-header');
    assert.ok(await toc.evaluate(button =>
      document.getElementById(button.getAttribute('aria-controls')) === button.nextElementSibling));
    await page.locator('.search-button').click();
    const bar = page.locator('.search-bar');
    const card = path => page.locator(`a.result-card[href="${baseURL + path}"]`);

    await bar.fill('Getting started');
    await card(docs).waitFor();
    for (const { id, name } of series) {
      await bar.fill(name + ' · Complete series');
      await card('/blog/series/' + id + '/').waitFor();
    }
    for (const { path, title } of await referencePages()) {
      await bar.fill(title.replace(' · CIRCT', ' · Reference'));
      await card(path).waitFor();
    }
    for (const { topic, slug, title } of articles) {
      await bar.fill(title);
      const result = card('/blog/' + slug + '/');
      await result.waitFor();
      assert.ok((await result.locator('h3').innerText()).includes(title), topic);
    }
    for (const { slug, demo } of articles.filter(article => ['apple2', 'gameboy'].includes(article.demo))) {
      await bar.fill(demo);
      await card('/blog/' + slug + '/').waitFor();
    }

    // The literal +, $ and ? must survive highlighting in both result cards
    // and previews. The title comes from the article, never from user markup.
    for (const [slug, literal] of [['cpu8', '+'], ['mos-6502-fetch', '$8001'], ['mos-6502-fetch', 'twice?']]) {
      const { title } = articles.find(article => article.slug === slug);
      await bar.fill(title);
      const result = card('/blog/' + slug + '/');
      await result.locator('h3 .highlight').filter({ hasText: literal }).waitFor();
      await result.hover();
      await page.locator('.preview-inner h1 .highlight').filter({ hasText: literal }).waitFor();
      assert.equal(await page.locator('.preview-inner h1').innerText(), title);
    }

    // Also check a term that occurs in the article body, outside its title.
    await bar.fill('BLTU');
    const path = '/blog/risc-v/';
    await card(path).hover();
    const { title } = articles.find(article => article.slug === 'risc-v');
    await page.locator('.preview-inner h1').filter({ hasText: title }).waitFor();
    await card(path).click();
    await page.waitForURL(baseURL + path);
    assert.equal(await page.locator('h1').innerText(), title);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}
