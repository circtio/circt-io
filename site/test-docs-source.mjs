import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { stageDocs } from './docs.mjs';

test('only a pinned public docs tree can enter a release', async t => {
  const root = await mkdtemp(join(tmpdir(), 'circt-docs-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const project = join(root, 'source');
  const target = join(root, 'release');
  const git = (...args) => execFileSync('git', args, { cwd: project, encoding: 'utf8' }).trim();
  const write = async (file, value) => {
    const path = join(project, file);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, value);
  };
  const commit = () => {
    git('add', '.');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false',
      'commit', '-q', '-m', 'Fixture');
    return git('rev-parse', 'HEAD');
  };

  await write('docs/public/index.md', 'Guides');
  await write('docs/public/reference/index.md', 'Reference');
  await write('docs/public/tools/coding-agents.md', 'Instructions');
  await write('docs/contributing/verification.md', 'Internal');
  await write('docs/circt.md', 'Old location');
  await write('.gitignore', 'draft.md\n');
  git('init', '-q');
  const pin = commit();
  await write('docs/public/draft.md', 'Ignored');
  await assert.rejects(stageDocs(project, undefined, target), /workspace pin/);
  await assert.rejects(stageDocs(project, '0'.repeat(40), target), /workspace pin/);
  await stageDocs(project, pin, target);
  const files = (await readdir(target, { recursive: true })).sort();
  assert.deepEqual(files, ['index.md', 'reference', 'reference/index.md', 'tools', 'tools/coding-agents.md']);

  await write('docs/public/index.md', 'Local edits');
  await assert.rejects(stageDocs(project, pin, target), /Unpublished/);
  const preview = join(root, 'preview');
  const ci = process.env.CI;
  try {
    process.env.CI = 'true';
    await assert.rejects(stageDocs(project, pin, preview, true), /local only/);
    delete process.env.CI;
    await stageDocs(project, pin, preview, true);
  } finally {
    if (ci === undefined) delete process.env.CI;
    else process.env.CI = ci;
  }
  assert.equal(await readFile(join(preview, 'index.md'), 'utf8'), 'Local edits');
  assert.equal(await readFile(join(target, 'index.md'), 'utf8'), 'Guides');

  await write('docs/public/index.md', 'Guides');
  await symlink('../contributing/verification.md', join(project, 'docs/public/leak.md'));
  await assert.rejects(stageDocs(project, pin, target), /Unpublished/);
  await assert.rejects(stageDocs(project, commit(), target), /Invalid public documentation file/);
});
