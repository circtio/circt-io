import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { articles, series } from './articles.mjs';
import { labSource } from './labs.mjs';
import { halfAdder, workflow } from './workflow.mjs';
import { agentTask, cases } from './agent-tasks.mjs';

// Exercise the downloaded files with either the pinned checkout or a
// separate installation of the SDK and example gems. The latter must not
// inherit the checkout's load path or Bundler environment.
const workspace = resolve(process.env.CIRCT_WEB || '../circt-workspace/packages/circt-web', '../..');
const installed = process.argv.includes('--installed');
const ruby = installed ? [] : ['--disable-gems', '-Ilib'];
const testEnv = installed ? { ...process.env } : { ...process.env, RHDL_MINIMAL_RUNTIME: '1' };
if (installed) {
  for (const key of ['BUNDLE_GEMFILE', 'CIRCT_WORKSPACE', 'RHDL_MINIMAL_RUNTIME', 'RUBYOPT']) delete testEnv[key];
}
const options = { cwd: installed ? tmpdir() : workspace, env: testEnv, encoding: 'utf8', timeout: 120000 };
const script = resolve('_site/labs/half_adder.rb');
assert.equal(await readFile(script, 'utf8'), halfAdder);
const basic = [workflow.design, workflow.test, workflow.inspect].join('\n\n');
const result = execFileSync('ruby', [...ruby, '-'], { ...options, input: basic });
assert.equal(result.trim(), '[1, 0]');
// An agent must be able to reproduce the failure and fix only the design.
const lab = await mkdtemp(resolve(tmpdir(), 'circt-agent-'));
try {
  const design = await readFile('_site/labs/agent/half_adder.rb', 'utf8');
  const check = await readFile('_site/labs/agent/check.rb', 'utf8');
  assert.equal(design.replace('a | b', 'a ^ b').trim(), workflow.design);
  await writeFile(resolve(lab, 'check.rb'), check);
  for (const [operator, status, output] of [['|', 1, '11'], ['^', 0, '10']]) {
    await writeFile(resolve(lab, 'half_adder.rb'), design.replace('a | b', 'a ' + operator + ' b'));
    const run = spawnSync('ruby', [...ruby, resolve(lab, 'check.rb')], { ...options, timeout: 15000 });
    assert.equal(run.status, status, run.stderr);
    assert.equal(run.stdout.trim().split('\n').length, 4);
    assert.equal(run.stdout.split('\n').filter(line => line.startsWith('FAIL')).length, status);
    assert.ok(run.stdout.includes('a=1 b=1 expected=10 actual=' + output), run.stdout);
  }
} finally { await rm(lab, { recursive: true, force: true }); }
console.log('Agent example reproduced the failing row and passed all four vectors after changing OR to XOR.');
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
assert.deepEqual(Object.keys(cases).sort(), articles.map(a => a.slug).sort());
for (const group of series) {
  const chapters = articles.filter(a => a.series === group.id);
  assert.ok(chapters.length >= 3, group.name);
  const path = '_site/blog/series/' + group.id + '/index.html';
  const index = await readFile(path, 'utf8');
  for (const chapter of chapters) {
    const { slug, demo } = chapter;
    const page = await readFile('_site/blog/' + slug + '/index.html', 'utf8');
    const example = resolve('_site/labs', slug, 'example.rb');
    assert.ok(index.includes('/blog/' + slug + '/'), path);
    assert.ok(page.includes('demo="' + demo + '"'), slug);
    assert.ok(page.includes('/labs/' + slug + '/example.rb'), slug);
    assert.ok(!page.includes('{{lab}}'), slug);
    assert.equal(await readFile(example, 'utf8'), await labSource(chapter));
    assert.ok(page.includes('<code>ruby example.rb</code>'), slug);
    const result = execFileSync('ruby', [...ruby, example], options);
    const { from, to, failure } = cases[slug];
    assert.ok(page.includes(agentTask(slug).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')), slug);
    const source = await readFile(example, 'utf8');
    assert.equal(source.split(from).length, 2, slug + ' needs a unique edit');
    const modified = spawnSync('ruby', [...ruby, '-'], { ...options, input: source.replace(from, () => to) });
    assert.equal(modified.status, 1, slug + ' must catch the documented regression');
    assert.ok(failure && modified.stderr.includes(failure), slug + ' expected ' + failure + ' in ' + modified.stderr);
    console.log(slug, '→', result.trim().split('\n').at(-1));
  }
}
