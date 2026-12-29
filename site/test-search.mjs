import assert from 'node:assert/strict';
import { articles, series } from './articles.mjs';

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

    // Hold an older request until the next result has already been drawn.
    // A slow response must not replace the current article preview.
    const first = baseURL + '/blog/gates/';
    const { promise: delay, resolve: release } = Promise.withResolvers();
    await page.route(first, async route => {
      await delay;
      await route.continue();
    }, { times: 1 });
    const requested = page.waitForRequest(first);
    const latest = articles.find(article => article.slug === 'counter').title;
    const heading = page.locator('.preview-inner h1');
    try {
      await bar.fill(articles.find(article => article.slug === 'gates').title);
      await requested;
      await bar.fill(latest);
      await heading.filter({ hasText: latest }).waitFor();
      const finished = page.waitForEvent('requestfinished', r => r.url() === first);
      release();
      await finished;
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      assert.equal(await heading.innerText(), latest, 'An earlier response replaced the selected preview');
    } finally {
      release();
    }

    await bar.fill('Getting started');
    await card(docs).waitFor();
    await bar.fill('Agent instructions');
    await card('/docs/tools/coding-agents').waitFor();
    await bar.fill('Embedding');
    await card('/docs/tools/embedding').waitFor();
    assert.equal(await page.locator('a.result-card').first().getAttribute('href'), baseURL + '/docs/tools/embedding');
    for (const { id, name } of series) {
      await bar.fill(name + ' · Architecture and contents');
      await card('/blog/series/' + id + '/').waitFor();
    }
    const published = await page.evaluate(() => fetch('/static/contentIndex.json').then(r => r.json()));
    const guides = Object.values(published).filter(({ slug }) => slug.startsWith('docs/'));
    assert.ok(guides.some(({ slug }) => slug === 'docs/reference/index'), 'Expected the technical reference');
    for (const { slug, title } of guides) {
      await bar.fill(title);
      await card('/' + slug.replace(/\/index$/, '/')).waitFor();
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

    // Also check a term that occurs in the article body, outside its title.
    await bar.fill('alu__overflow');
    const path = '/blog/cpu8-alu/';
    await card(path).hover();
    const { title } = articles.find(article => article.slug === 'cpu8-alu');
    await page.locator('.preview-inner h1').filter({ hasText: title }).waitFor();
    await card(path).click();
    await page.waitForURL(baseURL + path);
    assert.equal(await page.locator('h1').innerText(), title);
    // Exercise regex punctuation in both titles and previews independently
    // of the wording of the production posts. Use the published search code.
    const fixture = 'blog/highlight-test/index';
    const special = 'Bus test $8001 + 3 twice?';
    const index = await page.evaluate(() => fetch('/static/contentIndex.json').then(r => r.json()));
    index[fixture] = { slug: fixture, filePath: 'posts/highlight-test.html', title: special, content: special, links: [], tags: [] };
    await page.route('**/static/contentIndex.json', route => route.fulfill({ json: index }));
    await page.route(baseURL + '/blog/highlight-test/', route => route.fulfill({
      contentType: 'text/html', body: '<main class="popover-hint"><h1>' + special + '</h1></main>'
    }));
    await page.goto(baseURL + docs);
    await page.locator('.search-button').click();
    await bar.fill(special);
    const result = card('/blog/highlight-test/');
    await result.hover();
    for (const literal of ['+', '$8001', 'twice?']) {
      await result.locator('h3 .highlight').filter({ hasText: literal }).waitFor();
      await heading.locator('.highlight').filter({ hasText: literal }).waitFor();
    }
    assert.equal(await heading.innerText(), special);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}
