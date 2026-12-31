import { execFileSync } from 'node:child_process';

// Release builds read committed blobs, so ignored files, checkout filters
// and local symlinks cannot add content to the site.
export function committed(project, revision, path = '') {
  const git = (...args) => execFileSync('git', args, { cwd: project, maxBuffer: 32 * 1024 * 1024 });
  return git('ls-tree', '-r', '-z', revision + ':' + path).toString().split('\0').filter(Boolean).map(entry => {
    const [, mode, blob, file] = entry.match(/^(\d+) \w+ ([\da-f]+)\t(.+)$/s);
    return { file, regular: /^100(644|755)$/.test(mode), read: () => git('cat-file', 'blob', blob) };
  });
}
