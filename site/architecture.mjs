import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { layouts } from './maps.mjs';
import { escape, icon, sourceAt, web } from './source.mjs';
const { renderBlockDiagram } = await import(pathToFileURL(join(web, 'dist/embed/v1/diagrams.js')));

function port(block, side) {
  const [, face, delta] = /^([nsew])([+-]\d+)?$/.exec(side) || [];
  if (!face) throw new Error('Invalid port ' + side);
  const offset = Number(delta || 0);
  const { x, y, width, height } = block;
  const vertical = face === 'n' || face === 's';
  if (Math.abs(offset) >= (vertical ? width : height) / 2) throw new Error('Port outside ' + block.id);
  return vertical ? [x + width / 2 + offset, y + (face === 's' ? height : 0)] :
    [x + (face === 'e' ? width : 0), y + height / 2 + offset];
}

// A centered label sits above a horizontal segment or beside a vertical one.
// Crowded intersections can explicitly place the label in a clear area.
function caption(route, text) {
  const segments = route.slice(1).map(([x,y], i) => {
    const [u,v] = route[i];
    if (x !== u && y !== v) throw new Error('Diagonal segment in ' + text);
    return { dx: Math.abs(x-u), dy: Math.abs(y-v), x: (x+u)/2, y: (y+v)/2 };
  });
  const best = segments.sort((a,b) => b.dx+b.dy-a.dx-a.dy)[0];
  return best.dy ? [best.x + text.length * 4 + 10, best.y] : [best.x, best.y - 13];
}

export function systemDiagram(book) {
  const layout = layouts[book.id];
  const blocks = layout.cells.flatMap((cell, i) => {
    if (!cell) return [];
    const [id, short, note, title] = cell;
    const metadata = book.blocks.find(item => item.id === id);
    if (!metadata) throw new Error('Unknown block ' + book.id + '/' + id);
    return [{ ...metadata, short, note, title, x: 50 + i % 3 * 320, y: 48 + Math.floor(i/3) * 154, width: 220, height: 76 }];
  });
  if (blocks.length !== book.blocks.length || layout.routes.length !== book.links.length) {
    throw new Error('Incomplete diagram for ' + book.id);
  }
  const byId = new Map(blocks.map(b => [b.id, b]));
  const links = book.links.map(([from, to, signal]) => {
    const definition = layout.routes.find(([a,b]) => a === from && b === to);
    if (!definition) throw new Error('Missing route from ' + from + ' to ' + to);
    const [, , path, text, bits, position] = definition;
    const route = [port(byId.get(from), path[0]), ...path.slice(1,-1), port(byId.get(to), path.at(-1))];
    const label = text || signal;
    const center = caption(route, label);
    return { from, to, signal, route, bits, caption: { at: position ?? center, text: label } };
  });
  return { width: 960, height: Math.ceil(layout.cells.length / 3) * 154 + 18, blocks, links, title: book.title };
}

export function architecture(book) {
  const diagram = systemDiagram(book);
  const { blocks, links, width, height } = diagram;
  const { focus, timing } = layouts[book.id];
  const graph = renderBlockDiagram({
    ...diagram, blocks: blocks.map(b => ({ ...b, label: b.title ?? b.label }))
  }, {}, { topology: true });
  const blockName = id => escape(blocks.find(b => b.id === id).label);
  const wireList = (block, direction) => {
    const incoming = direction === 'to';
    const routes = links.filter(w => w[direction] === block.id);
    return !routes.length ? '' : `<div><dt>${incoming ? 'Inputs' : 'Outputs'}</dt>
      <dd>${routes.map(w => {
        const peer = incoming ? w.from : w.to;
        const name = escape(w.signal.replace(/ · [0-9]+$/, '').replace(/^[0-9]+-bit /, '')) +
          (w.bits ? ' · ' + w.bits + (w.bits === 1 ? ' bit' : ' bits') : '');
        return `<a href="#block-${peer}" data-part="${peer}"><span>${name}</span> ${incoming ? 'from' : 'to'} ${blockName(peer)}</a>`;
      }).join('')}</dd></div>`;
  };
  const targets = blocks.map(b => `<a class="map-target" aria-label="Inspect ${escape(b.label)}" title="${escape(b.label)}"
    data-part="${b.id}" href="#block-${b.id}" style="left:${b.x/width*100}%;top:${b.y/height*100}%;width:${b.width/width*100}%;height:${b.height/height*100}%">
    <span>${escape(b.short)}</span></a>`).join('');
  const parts = blocks.map(block => {
    const source = sourceAt(block.source);
    const chapter = book.chapters.find(c => c.slug === block.chapter);
    if (!chapter) throw new Error('Missing chapter for ' + block.id);
    return `<section id="block-${block.id}" data-info="${block.id}">
      <div><h3>${escape(block.label)}</h3><p>${escape(block.detail)}</p>
        <div class="map-references"><a href="/blog/${chapter.slug}/">${escape(chapter.title)} ${icon('arrow')}</a>
        <a class="map-source" href="${source.url}" title="${escape(block.source)}">${escape(source.file.split('/').at(-1))} ${icon('diagonal')}</a></div>
      </div><dl>${wireList(block, 'to')}${wireList(block, 'from')}</dl>
    </section>`;
  }).join('');
  return `<figure class="architecture" data-architecture="${focus}">
    <figcaption><strong>System architecture</strong><span>${escape(timing)}</span></figcaption>
    <div class="map-canvas">${graph}${targets}</div>
    <div class="part-index" aria-live="polite">${parts}</div>
    <div class="map-help">Select a block to inspect its connections, Ruby source and chapter.</div>
  </figure>`;
}
