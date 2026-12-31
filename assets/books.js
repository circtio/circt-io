const filter = document.querySelector('[data-book-search]');
if (filter) {
  filter.parentElement.hidden = false;
  const groups = [...document.querySelectorAll('.journal-group')];
  const status = document.querySelector('.filter-status');
  const normalize = text => text.toLowerCase().normalize('NFKC').replaceAll(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const search = () => {
    const query = normalize(filter.value);
    const terms = query.split(' ');
    let total = 0;
    for (const group of groups) {
      const name = group.querySelector('h2').textContent;
      let matches = 0;
      for (const story of group.querySelectorAll('.story')) {
        const text = normalize([name, story.textContent, story.dataset.index].join(' '));
        story.hidden = !terms.every(word => text.includes(word));
        if (!story.hidden) matches++;
      }
      // Open the parts that hold a match, and close them again afterwards.
      for (const part of group.querySelectorAll('.book-part')) {
        part.hidden = !part.querySelector('.story:not([hidden])');
        part.open = Boolean(query) && !part.hidden;
      }
      group.hidden = !matches;
      document.querySelector('.series-links a[href="#' + group.id + '"]').hidden = !matches;
      total += matches;
    }
    status.textContent = !query ? '' : !total ? 'No chapters match this search.' :
      total + (total === 1 ? ' matching chapter' : ' matching chapters');
  };
  filter.addEventListener('input', search);
  window.addEventListener('pageshow', search);
}

function responsiveMenu(menu, breakpoint) {
  const wide = matchMedia('(min-width:' + breakpoint + 'px)');
  menu.open = wide.matches;
  wide.addEventListener('change', () => { menu.open = wide.matches; });
  menu.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    menu.open = false;
    menu.querySelector('summary').focus();
  });
  menu.addEventListener('click', event => {
    if (!wide.matches && event.target.closest('a')) menu.open = false;
  });
}

const chapterList = document.querySelector('.book-menu details');
if (chapterList) {
  responsiveMenu(chapterList, 1140);
  if (chapterList.open) {
    const link = chapterList.querySelector('a[aria-current=page]');
    if (link.offsetTop + link.offsetHeight > chapterList.clientHeight) {
      chapterList.scrollTop = link.offsetTop - chapterList.clientHeight / 2;
    }
  }
}

const outline = document.querySelector('.essay-toc details');
if (outline) {
  responsiveMenu(outline, 1520);
  const sections = [...outline.querySelectorAll('a')].map(link => [link, document.getElementById(link.hash.slice(1))]);
  let selected = -1;
  let scheduled = false;
  function currentSection() {
    scheduled = false;
    const index = Math.max(0, sections.findLastIndex(([, node]) => node.getBoundingClientRect().top <= innerHeight * .24));
    if (index === selected || !sections.length) return;
    sections[selected]?.[0].removeAttribute('aria-current');
    sections[index][0].setAttribute('aria-current', 'location');
    selected = index;
  }
  currentSection();
  document.addEventListener('scroll', () => {
    if (!scheduled) requestAnimationFrame(currentSection);
    scheduled = true;
  }, { passive: true });
  new ResizeObserver(currentSection).observe(document.querySelector('.essay-body'));
}
