import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { articles, series } from './articles.mjs';

// Inspect the Pages artifact. The simulator and the widgets have separate
// asset checks in the workspace. No external network calls are needed.
export async function checkLinks(browser, web) {
  const files = new Set(await readdir('_site', { recursive: true }));
  const docs = new Map();
  const origin = 'https://circt.io';
  const page = await browser.newPage();
  try {
    const parse = async (name, selector) => page.evaluate(([xml, selector]) => {
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      if (doc.querySelector('parsererror')) throw new Error('Invalid XML');
      return Array.from(doc.querySelectorAll(selector), el => el.textContent);
    }, [await readFile(join('_site', name), 'utf8'), selector]);
    const published = articles.map(a => origin + '/blog/' + a.slug + '/');
    assert.deepEqual(await parse('blog/feed.xml', 'item > link'), published);
    const locations = await parse('sitemap.xml', 'url > loc');
    assert.equal(new Set(locations).size, locations.length, 'Duplicate sitemap entry');
    for (const url of [...published, ...series.map(group => origin + '/blog/series/' + group.id + '/')]) {
      assert.ok(locations.includes(url), 'Missing from sitemap: ' + url);
    }
    docs.set('sitemap.xml', { links: locations });

    for (const file of files) {
      if (!file.endsWith('.html') || file.startsWith('simulator/')) continue;
      const html = await readFile(join('_site', file), 'utf8');
      // A template keeps scripts and subresources inert while Chromium parses
      // markup, escaping, code blocks and inline SVG exactly as it would online.
      const data = await page.evaluate(source => {
        const template = document.createElement('template');
        template.innerHTML = source;
        const nodes = selector => Array.from(template.content.querySelectorAll(selector));
        return {
          ids: nodes('[id]').map(node => node.id),
          links: [...new Set(nodes('a[href],use[href],link[href],script[src],img[src],iframe[src],meta[property="og:image"]')
            .map(node => node.getAttribute('href') || node.getAttribute('src') || node.getAttribute('content')).filter(Boolean))]
        };
      }, html);
      docs.set(file, data);
    }
  } finally {
    await page.close();
  }

  const errors = new Set();
  let checked = 0;
  const github = new Set();
  // Build outputs can exist on disk without ever having been published.
  // List each pinned tree once, including directories used in /tree/ links.
  const trees = new Map();
  function tracked(root, revision, path) {
    const key = root + '@' + revision;
    if (!trees.has(key)) {
      const files = execFileSync('git', ['-C', root, 'ls-tree', '-r', '-t', '-z', '--name-only', revision],
        { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
      trees.set(key, new Set(files.split('\0')));
    }
    return trees.get(key).has(path.replace(/\/$/, ''));
  }
  for (const [file, { links }] of docs) {
    const path = origin + '/' + file.replace(/index\.html$/, '');
    for (const link of links) {
      const { origin: host, pathname, hash } = new URL(link, path);
      if (host === 'https://github.com') {
        const match = decodeURIComponent(pathname).match(/^\/circtio\/([^/]+)\/(?:blob|tree)\/(main|[0-9a-f]{40})\/(.+)$/);
        if (!match) continue;
        const [, repo, revision, source] = match;
        if (revision === 'main' && /^blog\/[^/]+\/index\.html$/.test(file)) {
          errors.add(file + ' → floating source revision ' + link);
        }
        const root = repo === 'circt-io' ? '.' : repo === 'circt-workspace' ? resolve(web, '../..') : resolve(web, '..', repo);
        const fullPath = join(root, source);
        if (!existsSync(fullPath) || (revision !== 'main' && !tracked(root, revision, source))) {
          errors.add(file + ' → ' + link);
        } else if (hash.startsWith('#L')) {
          const [, first, last = first] = hash.match(/^#L(\d+)(?:-L(\d+))?$/) || [];
          const lines = (await readFile(fullPath, 'utf8')).trimEnd().split('\n').length;
          if (!(first >= 1 && Number(first) <= Number(last) && last <= lines)) errors.add(file + ' → ' + link);
        }
        github.add(pathname);
        continue;
      }
      if (host !== origin) continue;
      checked++;
      const route = decodeURIComponent(pathname.slice(1));
      const index = route.endsWith('/') || !route ? route + 'index.html' : route + '/index.html';
      const target = [index, route, route + '.html'].find(candidate => files.has(candidate));
      if (!target || (hash && docs.has(target) && !docs.get(target).ids.includes(decodeURIComponent(hash.slice(1))))) {
        errors.add(file + ' → ' + link);
      }
    }
  }
  assert.deepEqual([...errors], [], 'Missing internal links or source files');
  console.log('Checked', checked, 'internal links in', docs.size - 1, 'HTML pages plus the sitemap, and', github.size, 'linked GitHub paths.');
}
