import { readFile } from 'node:fs/promises';

// Preserve the original .html URLs and publish only these authored fragments.
const groups = {
  'Language and tools': [
    'architecture', 'features/ruby-dsl', 'features/verilog-import', 'features/verilog-export',
    'features/gate-synthesis', 'features/circuit-diagrams', 'features/simulation'
  ],
  Components: [
    'features/component-library', 'components/combinational', 'components/sequential',
    'components/memory', 'components/state-machines'
  ],
  Examples: ['examples/alu', 'examples/counter', 'examples/memory'],
  Systems: ['showcase/6502', 'showcase/apple2', 'showcase/gameboy', 'showcase/riscv']
};

export async function referencePages() {
  const pages = await Promise.all(Object.values(groups).flat().map(async id => {
    const path = '/' + id + '.html';
    const body = await readFile(new URL('..' + path, import.meta.url), 'utf8');
    // The heading and its opening paragraph double as the page metadata.
    const intro = body.match(/<h1>([^<]+)<\/h1>\s*<p>([^<]+)<\/p>/);
    if (!intro) throw new Error('Expected a plain heading and summary in ' + path);
    return { id, path, body, heading: intro[1], description: intro[2] };
  }));
  const byId = new Map(pages.map(page => [page.id, page]));
  return pages.map(({ id, path, body, heading, description }) => {
    const links = Object.entries(groups).map(([group, ids]) => {
      const items = ids.map(key => {
        const target = byId.get(key);
        const current = key === id ? ' aria-current="page"' : '';
        return '<a href="' + target.path + '"' + current + '>' + target.heading + '</a>';
      });
      return '<div><h2>' + group + '</h2>' + items.join('') + '</div>';
    });
    return {
      path, title: heading + ' · CIRCT', description,
      content: '<article class="essay reference-body popover-hint">' + body + '</article>' +
        '<nav class="reference-links" aria-label="Reference guides">' + links.join('') + '</nav>',
      extras: '<link rel="stylesheet" href="/css/reference.css">'
    };
  });
}
