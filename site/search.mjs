import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// Quartz uses the same records for search and the docs sidebar. Directory
// pages need full slugs ending in /index to preserve their trailing slash.
export async function indexArticles(out, articles) {
  const path = join(out, 'static/contentIndex.json');
  const index = JSON.parse(await readFile(path, 'utf8'));
  const page = slug => readFile(join(out, slug + '.html'), 'utf8');

  // The site build replaces these two Quartz pages. Their old Markdown
  // contained inline styles, which otherwise turn up as search snippets.
  for (const slug of ['index', 'blog/index']) {
    const html = await page(slug);
    const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
    if (!description) throw new Error('Missing page description for ' + slug);
    index[slug].content = description;
  }

  // A content-only rebuild can reuse the previous index, even after a rename.
  for (const [key, entry] of Object.entries(index)) {
    if (entry.filePath.startsWith('posts/')) delete index[key];
  }
  const blog = index['blog/index'];
  blog.links = [...articles.map(article => 'blog/' + article.slug + '/'), 'blog/introducing-rhdl'];
  for (const { slug, topic, title, demo } of articles) {
    const key = 'blog/' + slug + '/index';
    const html = await page(key);
    // Index the introduction, headings, prose and captions from our template.
    // Skip navigation, controls and SVG labels. Keep HTML entities encoded
    // because Quartz inserts highlighted snippets into the results as HTML.
    const content = Array.from(html.matchAll(/<(p|h2|figcaption)\b[^>]*>([\s\S]*?)<\/\1>/g),
      match => match[2].replace(/<[^>]*>/g, '')).join(' ').replace(/\s+/g, ' ').trim();
    index[key] = {
      slug: key, filePath: 'posts/' + slug + '.html', title: topic + ' · ' + title,
      // The embed uses identifiers like "apple2" that differ from the topic.
      links: ['blog/'], tags: ['interactive', slug], content: content + ' Interactive ' + demo + ' widget.'
    };
  }
  await writeFile(path, JSON.stringify(index));
}
