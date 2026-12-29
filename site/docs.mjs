import { execFileSync } from 'node:child_process';
import { cp, lstat, mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

export const docsProject = web => resolve(web, '..', 'circt-docs');
const publicFile = /\.(md|png|svg|webp|gif|jpe?g)$/i;

// Preview edits only on explicit request. Release builds read committed blobs
// so ignored files, checkout filters and local symlinks cannot add content.
export async function stageDocs(project, pin, target, preview = false) {
  const git = (...args) => execFileSync('git', args, { cwd: project, encoding: 'utf8' }).trim();
  if (preview) {
    if (process.env.CI) throw new Error('Documentation previews are local only');
    await cp(join(project, 'docs/public'), target, {
      recursive: true, preserveTimestamps: true,
      filter: async path => {
        const stat = await lstat(path);
        return stat.isDirectory() || (stat.isFile() && publicFile.test(path));
      },
    });
  } else {
    if (!pin || git('rev-parse', 'HEAD') !== pin) {
      throw new Error('Initialize circt-docs at the workspace pin before building the site.');
    }
    if (git('status', '--porcelain', '--untracked-files=all', '--', 'docs/public')) {
      throw new Error('Unpublished documentation changes. Use --docs-working-tree to preview them locally.');
    }
    const entries = git('ls-tree', '-r', '-z', pin + ':docs/public').split('\0').filter(Boolean);
    for (const entry of entries) {
      const match = entry.match(/^100(?:644|755) blob ([\da-f]+)\t(.+)$/);
      if (!match || !publicFile.test(match[2])) throw new Error('Invalid public documentation file ' + entry);
      const [, blob, file] = match;
      const path = join(target, file);
      await mkdir(dirname(path), { recursive: true });
      const data = execFileSync('git', ['cat-file', 'blob', blob], { cwd: project, maxBuffer: 32 * 1024 * 1024 });
      await writeFile(path, data);
    }
  }
  for (const path of ['index.md', 'reference/index.md', 'tools/coding-agents.md']) {
    if (!(await lstat(join(target, path))).isFile()) throw new Error('Missing public guide ' + path);
  }
}

// The site owns the landing page and the journal. Only docs/public from the
// selected workspace component is mounted at /docs. Never change either tree.
export async function buildDocs(web, pin, preview) {
  if ((await readdir('quartz/content')).includes('docs')) {
    throw new Error('Move quartz/content/docs into circt-docs/docs/public before building.');
  }
  // Quartz respects the parent checkout's .gitignore, including build caches.
  const input = await mkdtemp(join(tmpdir(), 'circt-content-'));
  try {
    await cp('quartz/content', input, { recursive: true, preserveTimestamps: true });
    await stageDocs(docsProject(web), pin, join(input, 'docs'), preview);
    console.log('Building documentation from circt-docs ' + (preview ? 'working tree' : pin));
    execFileSync(process.execPath, ['--no-deprecation', 'quartz/bootstrap-cli.mjs', 'build', '-d', input, '-o', '../quartz-output'],
      { cwd: 'quartz', stdio: 'inherit' });
  } finally {
    await rm(input, { recursive: true, force: true });
  }
}
