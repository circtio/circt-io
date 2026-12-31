import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { readBooks } from './books.mjs';

test('only the pinned web pages of a book can enter a release', async t => {
  const project = await mkdtemp(join(tmpdir(), 'circt-books-test-'));
  t.after(() => rm(project, { recursive: true, force: true }));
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
  const manifest = { number: 1, slug: 'cpu8', title: 'A book', pdf: 'book.pdf', pages: [{ slug: 'one', sections: [] }] };

  await write('01-a-book/web/book.json', JSON.stringify(manifest));
  await write('01-a-book/web/one.html', 'Published');
  await write('01-a-book/web/images/a.png', 'picture');
  await write('01-a-book/book.pdf', 'print');
  await write('01-a-book/manuscript/one.md', 'Not part of the site');
  await write('01-a-book/original/old.pdf', 'Not part of the site');
  git('init', '-q');
  const revision = commit();
  await assert.rejects(readBooks({ project, revision: '0'.repeat(40) }), /Fetch circt-books revision/);
  const [book] = await readBooks({ project, revision });
  assert.equal(book.pages[0].html, 'Published');
  assert.equal(book.name, 'CPU8');
  assert.deepEqual([...book.files.keys()], ['book.pdf', 'images/a.png']);

  // Local edits stay out of a release, and can be previewed outside CI.
  await write('01-a-book/web/one.html', 'Local edits');
  assert.equal((await readBooks({ project, revision }))[0].pages[0].html, 'Published');
  const ci = process.env.CI;
  try {
    process.env.CI = 'true';
    await assert.rejects(readBooks({ project, preview: true }), /local only/);
    delete process.env.CI;
    assert.equal((await readBooks({ project, preview: true }))[0].pages[0].html, 'Local edits');
  } finally {
    if (ci === undefined) delete process.env.CI;
    else process.env.CI = ci;
  }

  await write('01-a-book/web/script.js', 'alert(1)');
  await assert.rejects(readBooks({ project, revision: commit() }), /Invalid book file/);
  await rm(join(project, '01-a-book/web/script.js'));
  await symlink('../manuscript/one.md', join(project, '01-a-book/web/leak.html'));
  await assert.rejects(readBooks({ project, revision: commit() }), /Invalid book file/);
  await rm(join(project, '01-a-book/web/leak.html'));
  await write('01-a-book/web/book.json', JSON.stringify({ ...manifest, pages: [{ slug: 'two', sections: [] }] }));
  await assert.rejects(readBooks({ project, revision: commit() }), /Missing two.html/);
});
