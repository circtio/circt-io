// Render only local art. No account, web server or built site is involved.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { composePreview } from './preview.mjs';

const { values: { check, vectors } } = parseArgs({
  options: { check: { type: 'boolean' }, vectors: { type: 'string' } }
});
const here = fileURLToPath(new URL('.', import.meta.url));
const root = resolve(here, '../..');
const out = join(root, 'brand');
const web = resolve(process.env.CIRCT_WEB || join(root, '../circt-workspace/packages/circt-web'));
const { chromium } = createRequire(join(web, 'package.json'))('playwright');
const fonts = await Promise.all(['geist', 'geist-mono'].map(async (name, i) => {
  const data = await readFile(join(web, 'widgets/fonts', name + '.woff2'), 'base64');
  return `@font-face{font-family:"${i ? 'Geist Mono' : 'Geist'}";font-weight:100 900;src:url(data:font/woff2;base64,${data}) format("woff2")}`;
}));

const logo = await readFile(join(root, 'assets/mark.svg'), 'utf8');
const mark = logo.match(/<svg[^>]+>([\s\S]+)<\/svg>/)[1];
const header = (await readFile(join(here, 'header.svg'), 'utf8'))
  .replace('{{mark}}', mark.replaceAll('#184be4', '#1748d9'))
  .replace('<defs>', `<defs><style>${fonts.join('')}</style>`);
const avatar = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <rect width="1024" height="1024" fill="#1748d9"/>
  <g transform="translate(512 512) scale(18.2) translate(-21 -20)" fill="none">
    ${mark.replaceAll('#184be4', '#faf9f5')}
  </g>
</svg>`;

if (vectors) {
  await mkdir(vectors, { recursive: true });
  await writeFile(join(vectors, 'avatar.svg'), avatar);
  await writeFile(join(vectors, 'header.svg'), header);
  await copyFile(join(web, 'widgets/fonts/OFL.txt'), join(vectors, 'OFL.txt'));
}

const profile = (await readFile(join(out, 'profile.txt'), 'utf8')).trim().split(/\r?\n/);
assert.equal(profile.length, 4);
assert.equal(profile[0], '@circtai');
assert.ok(profile[2].length <= 160);

const browser = await chromium.launch();
async function checkHeader(page, width, height) {
  // The mobile editor shows a 540 × 216 window. A 3:1 input loses
  // 54 pixels on each side there when it is fitted to the height.
  assert.equal(width * 216 / height, 540, 'Fit the mobile crop without zooming');
  const bounds = await page.evaluate(() => ['wordmark', 'circuit', 'signals'].map(id => {
    const { left, right, top, bottom } = document.getElementById(id).getBoundingClientRect();
    return { id, left, right, top, bottom };
  }));
  for (const ratio of [5 / 2, 3]) {
    const trim = (height - width / ratio) / 2;
    const avatarTop = height - trim - width * 0.13;
    for (const { id, left, right, top, bottom } of bounds) {
      assert.ok(left >= 90 && right <= width - 90, id + ' needs space on both sides');
      assert.ok(top >= trim + 30 && bottom <= height - trim - 30, id + ' clipped by profile crop');
      assert.ok(left >= width * 0.29 || bottom < avatarTop, id + ' covered by avatar');
    }
  }
}

async function render(name, width, height, content) {
  const page = await browser.newPage({ viewport: { width, height }, offline: true });
  await page.setContent(`<!doctype html><style>body{margin:0}svg{display:block}</style>${content}`);
  await page.evaluate(() => document.fonts.ready);
  assert.ok(await page.evaluate(() => [...document.fonts].every(f => f.status === 'loaded')));
  assert.ok(await page.evaluate(() => document.body.scrollHeight <= innerHeight && document.body.scrollWidth <= innerWidth));
  if (name === 'header') await checkHeader(page, width, height);
  if (name === 'preview/profile') {
    assert.deepEqual(await page.locator('.banner').evaluateAll(images =>
      images.map(img => [img.clientWidth, img.clientHeight, getComputedStyle(img).objectFit])
    ), [[600, 200, 'cover'], [360, 144, 'cover']]);
  }
  const png = await page.screenshot({ type: 'png' });
  await page.close();
  assert.equal(png.readUInt32BE(16), width);
  assert.equal(png.readUInt32BE(20), height);
  assert.ok(png.length < 2_000_000);
  const path = join(out, name + '.png');
  if (check) {
    assert.ok((await readFile(path)).equals(png), 'Regenerate ' + path);
  } else {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, png);
  }
  console.log(name, width + '×' + height, png.length, 'bytes');
  return 'data:image/png;base64,' + png.toString('base64');
}

try {
  const images = {
    header: await render('header', 1500, 600, header),
    avatar: await render('avatar', 1024, 1024, avatar)
  };
  const preview = composePreview({ ...images, profile });
  await render('preview/profile', 1120, 640, `<style>${fonts.join('')}</style>${preview}`);
} finally {
  await browser.close();
}
