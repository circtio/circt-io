// Let a keyboard user scroll a wide example. Avoid adding tab stops for
// short commands that fit. Quartz scrolls the code itself, essays the pre.
const blocks = document.querySelectorAll(
  '#quartz-body article pre > code, #quartz-body article .table-container, .essay-body pre, .essay-body .table-wrap, .essay-body .drawing'
);
if (blocks.length) {
  const update = block => {
    if (block.scrollWidth > block.clientWidth || block.scrollHeight > block.clientHeight) block.setAttribute('tabindex', '0');
    else block.removeAttribute('tabindex');
  };
  const observer = new ResizeObserver(entries => {
    for (const { target } of entries) update(target);
  });
  blocks.forEach(block => observer.observe(block));
  document.fonts.ready.then(() => blocks.forEach(update));
}
