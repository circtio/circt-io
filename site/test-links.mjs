import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { bookURL, booksProject, booksRevision, pageURL, readBooks } from './books.mjs';
import { docsProject } from './docs.mjs';

// Previous public links include headings in the guides and 19 standalone
// tutorials. Check the built files as well as the browser's actual destination.
export async function checkGuideRedirects(browser, base) {
  const redirects = JSON.parse(await readFile('site/redirects.json', 'utf8'));
  const page = await browser.newPage({ javaScriptEnabled: false });
  try {
    assert.equal(Object.keys(redirects).length, 19);
    for (const [old, target] of Object.entries(redirects)) {
      await page.goto(base + old, { waitUntil: 'commit' });
      await page.waitForURL(base + target);
      const start = page.locator('article h2[id="' + target.split('#')[1] + '"]');
      await start.waitFor();
      const hasRuby = await start.evaluate(heading => {
        for (let node = heading.nextElementSibling; node && node.tagName !== 'H2'; node = node.nextElementSibling) {
          if (node.querySelector('code[data-language=ruby]')) return true;
        }
        return false;
      });
      assert.ok(hasRuby, old + ' should reach an example');
    }
  } finally {
    await page.close();
  }
  console.log('All 19 reference bookmarks reach the corresponding examples without scripts.');
}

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
    const books = await readBooks();
    const published = books.map(book => origin + bookURL(book));
    for (const feed of ['books/feed.xml', 'blog/feed.xml']) assert.deepEqual(await parse(feed, 'item > link'), published);
    const locations = await parse('sitemap.xml', 'url > loc');
    assert.equal(new Set(locations).size, locations.length, 'Duplicate sitemap entry');
    const search = JSON.parse(await readFile('_site/static/contentIndex.json', 'utf8'));
    const bookmarks = JSON.parse(await readFile('site/guide-bookmarks.json', 'utf8'));
    const redirects = JSON.parse(await readFile('site/redirects.json', 'utf8'));
    for (const old of Object.keys(redirects)) {
      assert.ok(!locations.includes(origin + old) && !search[old.slice(1)], 'Retired reference indexed ' + old);
    }
    const guidePaths = Array.from(files).filter(file => file.startsWith('docs/') && file.endsWith('.html'));
    const publicFiles = await readdir(resolve(docsProject(web), 'docs/public'), { recursive: true });
    const expected = publicFiles.filter(file => file.endsWith('.md'))
      .map(file => 'docs/' + file.slice(0, -3) + '.html').sort();
    assert.deepEqual(guidePaths.sort(), expected, 'Published documentation must match the public tree');
    const indexed = Object.keys(search).filter(slug => slug.startsWith('docs/')).map(slug => slug + '.html');
    assert.deepEqual(indexed.sort(), expected, 'Search should contain only the public pages');
    for (const file of guidePaths) {
      const slug = file.slice(0, -5);
      assert.ok(search[slug] && locations.includes(origin + '/' + slug.replace(/\/index$/, '/')), file);
    }
    for (const url of [origin + '/books/', ...published, ...books.flatMap(book => book.pages.map(item => origin + pageURL(book, item)))]) {
      assert.ok(locations.includes(url), 'Missing from sitemap: ' + url);
    }
    // The archived article is the only page left under the former address.
    assert.deepEqual(locations.filter(url => url.startsWith(origin + '/blog/')), [origin + '/blog/introducing-rhdl']);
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
          listing: Boolean(template.content.querySelector('.page-listing')),
          articleLinks: nodes('article a[href]').map(node => node.getAttribute('href')),
          links: [...new Set(nodes('a[href],use[href],link[href],script[src],img[src],iframe[src],meta[property="og:image"]')
            .map(node => node.getAttribute('href') || node.getAttribute('src') || node.getAttribute('content')).filter(Boolean))]
        };
      }, html);
      docs.set(file, data);
    }
    // Every guide must be reachable through the authored indexes, even
    // when scripts are off and the explorer has not been populated.
    for (const file of guidePaths) {
      assert.ok(!docs.get(file).listing, 'Duplicate directory listing on ' + file);
      if (file === 'docs/index.html') continue;
      const route = '/' + file.slice(0, -5).replace(/\/index$/, '/');
      const parent = new URL('./', origin + route.replace(/\/$/, ''));
      const index = parent.pathname.slice(1) + 'index.html';
      assert.ok(docs.get(index)?.articleLinks.some(link => new URL(link, parent).href.split('#')[0] === origin + route),
        'Missing link from ' + index + ' to ' + route);
    }
    for (const [route, ids] of Object.entries(bookmarks)) {
      assert.ok(locations.includes(origin + route), 'Missing guide ' + route);
      const file = route.slice(1) + (route.endsWith('/') ? 'index' : '') + '.html';
      for (const id of ids) assert.ok(docs.get(file)?.ids.includes(id), 'Missing bookmark ' + route + '#' + id);
    }
  } finally {
    await page.close();
  }

  const moved = JSON.parse(await readFile('site/moved.json', 'utf8'));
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
  const counted = new Map();
  function lineCount(root, revision, source, fullPath) {
    if (!counted.has(fullPath)) {
      const content = revision === 'main' ? readFileSync(fullPath, 'utf8')
        : execFileSync('git', ['-C', root, 'show', revision + ':' + source], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
      counted.set(fullPath, content.trimEnd().split('\n').length);
    }
    return counted.get(fullPath);
  }
  for (const [file, { links }] of docs) {
    const path = origin + '/' + file.replace(/index\.html$/, '');
    for (const link of links) {
      const { origin: host, pathname, hash } = new URL(link, path);
      if (host === 'https://github.com') {
        const match = decodeURIComponent(pathname).match(/^\/circtio\/([^/]+)\/(?:blob|tree)\/(main|[0-9a-f]{40})\/(.+)$/);
        if (!match) continue;
        const [, repo, revision, source] = match;
        if (revision === 'main' && /^(?:books|docs)\//.test(file)) {
          errors.add(file + ' → floating source revision ' + link);
        }
        const root = repo === 'circt-io' ? '.' : repo === 'circt-books' ? booksProject : repo === 'circt-workspace' ? resolve(web, '../..') : resolve(web, '..', repo);
        const fullPath = join(root, source);
        // A checkout of the books may be at a later revision than the site.
        if (repo === 'circt-books' ? revision !== booksRevision || !tracked(root, revision, source)
          : !existsSync(fullPath) || (revision !== 'main' && !tracked(root, revision, source))) {
          errors.add(file + ' → ' + link);
        } else if (hash.startsWith('#L')) {
          const [, first, last = first] = hash.match(/^#L(\d+)(?:-L(\d+))?$/) || [];
          const lines = lineCount(root, revision, source, fullPath);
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
      // A former article sends every visitor to the same chapter, whatever
      // section an older link asks for.
      if (!target || (hash && !Object.hasOwn(moved, pathname) && docs.has(target) && !docs.get(target).ids.includes(decodeURIComponent(hash.slice(1))))) {
        errors.add(file + ' → ' + link);
      }
    }
  }
  assert.deepEqual([...errors], [], 'Missing internal links or source files');
  console.log('Checked', checked, 'internal links in', docs.size - 1, 'HTML pages plus the sitemap, and', github.size, 'linked GitHub paths.');
}
