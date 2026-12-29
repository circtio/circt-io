import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { articles, series } from './articles.mjs';
import { halfAdder, workflow } from './workflow.mjs';

// Use the artifacts a reader would download and the same minimal checkout
// command printed in the journal. No native extension is required.
const workspace = resolve(process.env.CIRCT_WEB || '../circt-workspace/packages/circt-web', '../..');
const script = resolve('_site/labs/half_adder.rb');
assert.equal(await readFile(script, 'utf8'), halfAdder);
const basic = [workflow.design, workflow.test, workflow.inspect].join('\n\n');
const result = execFileSync('ruby', ['--disable-gems', '-Ilib', '-'], {
  cwd: workspace, env: { ...process.env, RHDL_MINIMAL_RUNTIME: '1' }, input: basic, encoding: 'utf8'
});
assert.equal(result.trim(), '[1, 0]');
if (process.argv.includes('--compiled')) {
  const cwd = await mkdtemp(resolve(tmpdir(), 'circt-workflow-'));
  try {
    execFileSync('bundle', ['exec', 'ruby', '-I', resolve(workspace, 'lib'), script], {
      cwd, env: { ...process.env, BUNDLE_GEMFILE: resolve(workspace, 'Gemfile'), CIRCT_WORKSPACE: workspace },
      timeout: 120000
    });
    const rtl = await readFile(resolve(cwd, 'HalfAdder.v'), 'utf8');
    assert.match(rtl, /module\s+HalfAdder\b/);
    assert.match(rtl, /assign sum\s*=\s*a\s*\^\s*b/);
    assert.match(rtl, /assign carry\s*=\s*a\s*&\s*b/);
    console.log('Half adder passed its Ruby truth table and exported both outputs.');
  } finally { await rm(cwd, { recursive: true, force: true }); }
}
assert.equal(articles.length, new Set(articles.map(a => a.slug)).size);
assert.equal(series.length, 6);
for (const group of series) {
  const chapters = articles.filter(a => a.series === group.id);
  assert.ok(chapters.length >= 3, group.name);
  const path = '_site/blog/series/' + group.id + '/index.html';
  const index = await readFile(path, 'utf8');
  for (const { slug, demo } of chapters) {
    const page = await readFile('_site/blog/' + slug + '/index.html', 'utf8');
    const example = resolve('_site/labs', slug, 'example.rb');
    assert.ok(index.includes('/blog/' + slug + '/'), path);
    assert.ok(page.includes('demo="' + demo + '"'), slug);
    assert.ok(page.includes('/labs/' + slug + '/example.rb'), slug);
    assert.ok(!page.includes('{{lab}}'), slug);
    assert.equal(await readFile(example, 'utf8'), await readFile('labs/' + slug + '/example.rb', 'utf8'));
    const result = execFileSync('ruby', ['--disable-gems', '-Ilib', example], {
      cwd: workspace, env: { ...process.env, RHDL_MINIMAL_RUNTIME: '1' }, encoding: 'utf8', timeout: 120000
    });
    console.log(slug, '→', result.trim().split('\n').at(-1));
  }
}
