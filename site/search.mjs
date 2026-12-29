import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// Quartz resolves directory records named /index to trailing slash URLs.
// Legacy reference pages keep their explicit .html extension.
export async function indexArticles(out, articles, series, references) {
  const path = join(out, 'static/contentIndex.json');
  const index = JSON.parse(await readFile(path, 'utf8'));
  const page = file => readFile(join(out, file), 'utf8');
  const words = html => Array.from(html.matchAll(/<(p|h2|h3|figcaption)\b[^>]*>([\s\S]*?)<\/\1>/g),
    match => match[2].replace(/<[^>]*>/g, '')).join(' ').replace(/\s+/g, ' ').trim();

  // A content-only rebuild may reuse the last index, even after a rename.
  for (const [key, entry] of Object.entries(index)) {
    if (/^(posts|references)\//.test(entry.filePath)) delete index[key];
  }
  for (const slug of ['index','blog/index']) {
    const html = await page(slug + '.html');
    const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
    if (!description) throw new Error('Missing page description for ' + slug);
    index[slug].content = description;
    index[slug].title = slug === 'index' ? 'CIRCT · Hardware design for developers and agents' : 'Engineering blog';
  }
  index['blog/index'].links = [...series.map(s => 'blog/series/' + s.id + '/'), 'blog/introducing-rhdl'];

  for (const { id, name, description, title, program } of series) {
    const slug = 'blog/series/' + id + '/index';
    const chapters = articles.filter(a => a.series === id);
    index[slug] = {
      slug, filePath: 'posts/series/' + id + '.html', title: name + ' · Architecture and contents',
      links: chapters.map(a => 'blog/' + a.slug + '/'), tags: ['series', id],
      content: [title, description, program].join(' ')
    };
  }
  for (const article of articles) {
    const slug = 'blog/' + article.slug + '/index';
    const html = await page(slug + '.html');
    const content = words(html);
    const probes = html.match(/<circt-widget id="machine"[^>]+probes="([^"]+)"/)?.[1].split(',') ?? [];
    index[slug] = {
      slug, filePath: 'posts/' + article.slug + '.html', title: article.topic + ' · ' + article.title,
      links: ['blog/series/' + article.series + '/'], tags: ['interactive', article.slug],
      content: content + ' ' + [article.demo, article.preset, ...probes].join(' ')
    };
  }
  for (const ref of references) {
    const slug = ref.path.slice(1);
    index[slug] = {
      slug, filePath: 'references/' + slug, title: ref.title.replace(' · CIRCT','') + ' · Reference',
      links: ['docs/'], tags: ['reference'], content: words(ref.content.split('</article>')[0])
    };
  }
  await writeFile(path, JSON.stringify(index));
}
