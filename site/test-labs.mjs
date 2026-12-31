import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { halfAdder, workflow } from './workflow.mjs';
import { add8 } from '../assets/home/adder.js';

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
// The simulator editor and existing downloads share this regression.
const lab = await mkdtemp(resolve(tmpdir(), 'circt-half-adder-'));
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
console.log('The half-adder regression caught the failing row and passed all four vectors after changing OR to XOR.');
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

// The homepage wires up eight one-bit stages. Check the displayed outputs
// for every pair of inputs against the pinned, parameterized Ruby design.
if (!installed) {
  const results = execFileSync('ruby', [...ruby, '-'], { ...options, encoding: null, input: `require 'circt/components'
adder = CIRCT::HDL::RippleCarryAdder.new('homepage', width: 8)
adder.set_input(:cin, 0)
output = []
256.times do |a|
  adder.set_input(:a, a)
  256.times do |b|
    adder.set_input(:b, b)
    adder.propagate
    output << adder.get_output(:sum) << adder.get_output(:cout) << adder.get_output(:overflow)
  end
end
STDOUT.binmode.write(output.pack('C*'))
` });
  assert.equal(results.length, 3 * 65536);
  for (let a = 0; a < 256; a++) {
    for (let b = 0; b < 256; b++) {
      const { total, carry, overflow } = add8(a, b);
      const i = (256 * a + b) * 3;
      assert.deepEqual([total, carry, overflow], [...results.subarray(i, i + 3)], 'Adder inputs ' + a + ', ' + b);
    }
  }
  console.log('Homepage sum, carry and signed overflow match circt-rb for all 65,536 inputs.');
}
