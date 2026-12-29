// Check the publishing contract separately from the browser and Ruby runtime.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { articles, series, seriesURL } from './articles.mjs';
import { systemDiagram } from './architecture.mjs';

function checkRoutes(book) {
  const { blocks, links, width, height } = systemDiagram(book);
  const segments = links.flatMap(w => w.route.slice(1).map(([x,y], i) => {
    const [u,v] = w.route[i];
    assert.ok(x >= 0 && x <= width && y >= 0 && y <= height, 'Off canvas ' + w.signal);
    assert.ok((x === u) !== (y === v), 'Invalid routing segment ' + w.signal);
    return { x: Math.min(x,u), y: Math.min(y,v), width: Math.abs(x-u), height: Math.abs(y-v), id: w.signal };
  }));
  const captions = links.map(({ caption: { at: [x,y], text } }) => {
    const half = text.length * 4 + 1;
    return { x: x - half, y: y - 7, width: half * 2, height: 14, id: text };
  });
  const clear = (a,b) => assert.ok(a.x >= b.x+b.width || b.x >= a.x+a.width ||
    a.y >= b.y+b.height || b.y >= a.y+a.height, book.id + ' diagram overlap ' + a.id + ' / ' + b.id);
  for (const block of blocks) for (const item of [...segments,...captions]) clear(block, item);
  for (const [i, caption] of captions.entries()) {
    for (const other of [...segments,...captions.slice(i+1)]) clear(caption, other);
  }
}

const counts = { foundations: 7, cpu8: 8, 'mos-6502': 8, 'apple-ii': 10, 'game-boy': 11, 'risc-v': 12 };
const preserved = ['gates', 'full-adder', 'counter', 'cpu8-alu', 'cpu8', 'cpu8-display',
  'mos-6502-fetch', 'mos-6502-decoder', 'mos-6502', 'apple-ii', 'apple-ii-bus', 'apple-ii-keyboard',
  'game-boy-cpu', 'game-boy-lcd', 'game-boy-joypad', 'game-boy',
  'risc-v', 'risc-v-registers', 'risc-v-pipeline', 'risc-v-xv6'];
const read = path => readFileSync('_site/' + path, 'utf8');
assert.equal(articles.length, 56);
assert.deepEqual(series.map(book => book.id), Object.keys(counts));
assert.equal(new Set(articles.map(a => a.slug)).size, 56);
for (const slug of preserved) assert.ok(articles.some(a => a.slug === slug), 'Missing article ' + slug);
const demos = JSON.parse(read('embed/v1/catalog.json'));
const index = read('blog/index.html'), feed = read('blog/feed.xml'), sitemap = read('sitemap.xml');
const search = JSON.parse(read('static/contentIndex.json'));
const instructions = 'docs/tools/coding-agents';
const home = read('index.html');
assert.ok(home.includes('href="/' + instructions + '"'), 'Missing direct link to agent instructions');
assert.doesNotMatch(home, /id="agent"|Debug a failing hardware test|data-verification|data-patch|Copy task/);
assert.equal(search[instructions].title, 'Agent instructions');
assert.ok(sitemap.includes('/' + instructions + '</loc>'));
assert.doesNotMatch(read(instructions + '.html'), /#agent\b|adder-lab|Define the agent task/);
for (const book of series) {
  checkRoutes(book);
  const path = seriesURL(book);
  const page = read(path + 'index.html');
  const chapters = articles.filter(a => a.series === book.id);
  const program = demos.find(item => item.demo === book.demo).programs.find(p => p.id === book.id);
  assert.equal(chapters.length, counts[book.id], book.id);
  assert.equal(program.preset, book.preset);
  assert.deepEqual(chapters.map(a => a.checkpoint), program.checkpoints.map(p => p.id));
  assert.ok(index.includes(path) && page.includes('data-architecture') && sitemap.includes(path));
  assert.ok(book.blocks.length >= 5);
  assert.equal(new Set(book.blocks.map(block => block.id)).size, book.blocks.length);
  for (const block of book.blocks) {
    assert.ok(chapters.some(c => c.slug === block.chapter));
    assert.ok(page.includes('data-block="' + block.id + '"'), block.id);
    assert.ok(book.links.some(([from, to]) => from === block.id || to === block.id), block.id);
  }
  for (const a of chapters) {
    const link = '/blog/' + a.slug + '/';
    const html = read(link + 'index.html');
    for (const source of [page, feed, sitemap]) assert.ok(source.includes(link), link);
    assert.ok(search[link.slice(1) + 'index']?.content.length > 900, a.slug);
    assert.ok(existsSync('_site/assets/cards/' + a.slug + '.png'), a.slug);
    assert.ok(html.includes('checkpoint="' + a.checkpoint + '"') && html.includes('id="machine"'), a.slug);
    const observations = [...html.matchAll(/<output\b(?=[^>]*\bdata-history\b)[^>]*\bdata-pin="([^"]+)"/g)];
    assert.ok(observations.some(([,pin]) => pin !== 'ticks'), a.slug + ' needs an observation tied to the waveform cursor');
    assert.ok(html.includes('class="source-excerpt"'), a.slug);
    assert.ok(html.includes('/labs/' + a.slug + '/example.rb'), a.slug);
    assert.doesNotMatch(html, /agent-task|Reproduce a failure with a coding agent|Copy task/i, a.slug);
    assert.ok(html.includes('aria-current="page"') && html.includes('aria-label="In this chapter"'), a.slug);
    assert.doesNotMatch(html, /\{\{(?:lab|source|widget|program|architecture|machine)\b/);
    assert.doesNotMatch(html, /github\.com\/circtio\/[\w-]+\/(?:blob|tree)\/main\//);
    const ids = Array.from(html.matchAll(/\sid="([^"]+)"/g), m => m[1]);
    assert.equal(ids.length, new Set(ids).size, a.slug + ' duplicate id');
  }
}
console.log('Verified the six books, 56 chapter routes, diagrams, source excerpts, labs, previews, RSS and search.');
