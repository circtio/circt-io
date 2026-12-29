import { createRequire } from 'node:module';
import { join } from 'node:path';
import { serve } from './serve.mjs';

// Render link previews from the same typography and artwork as the site.
// Chromium and the fonts are already installed for the browser checks.
export async function renderCards(web, out, articles, series) {
  const { chromium } = createRequire(join(web, 'package.json'))('playwright');
  const browser = await chromium.launch();
  const { app, base } = await serve();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
    await page.goto(base + '/blog/');
    const covers = [
      { slug: 'site', topic: 'circt.io', title: 'Hardware design for developers and agents', demo: 'gates' },
      { slug: 'blog', topic: 'Engineering blog', title: 'Hardware architecture in Ruby', demo: 'gameboy' },
      ...series.map(({ id, art, name, title }) => ({ slug: 'series-' + id, demo: art, title, topic: name })),
      ...articles.map(a => ({...a, demo: a.art}))
    ];
    await page.addStyleTag({ content: `
      body { display: grid; grid-template-columns: 53% 47%; height: 630px }
      .card-copy { display: flex; flex-direction: column; align-items: start; padding: 70px 50px 66px 64px }
      .brand { font-size: 40px; gap: 14px }
      .brand img { width: 54px; height: 54px }
      .topic { margin-block: auto 16px; font-size: 23px }
      h1 { font-size: 61px; text-wrap: balance; letter-spacing: -.05em }
      .art { display:flex; align-items:center; aspect-ratio:auto; margin:0; border-radius:0; background-size:20px 20px }
      .art svg { min-width:116%; margin-left:-8% }
    ` });
    // Hold on to the original illustration nodes to preserve all SVG geometry.
    await page.evaluate(() => {
      const copy = document.createElement('div');
      copy.className = 'card-copy';
      const topic = document.createElement('div');
      topic.className = 'topic';
      copy.append(document.querySelector('.brand'), topic, document.querySelector('h1'));
      const artwork = Array.from(document.querySelectorAll('.art'));
      document.body.replaceChildren(copy, ...artwork);
    });
    for (const { slug, title, topic, demo } of covers) {
      await page.evaluate(async ({ title, topic, demo }) => {
        document.querySelector('h1').textContent = title;
        document.querySelector('.topic').textContent = topic;
        for (const art of document.querySelectorAll('.art')) art.hidden = !art.classList.contains('art-' + demo);
        await document.fonts.ready;
        const heading = document.querySelector('h1');
        heading.style.fontSize = '';
        for (let size = 61; size >= 39 && document.body.scrollHeight > innerHeight; size -= 2) {
          heading.style.fontSize = size + 'px';
        }
        if (document.body.scrollHeight > innerHeight) throw new Error('Link preview too tall for ' + title);
      }, { title, topic, demo });
      await page.screenshot({ path: join(out, 'assets/cards', slug + '.png') });
    }
  } finally {
    app.closeAllConnections();
    app.close();
    await browser.close();
  }
}
