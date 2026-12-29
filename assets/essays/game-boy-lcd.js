const board = document.querySelector('#machine')
const planes = name => document.querySelector('[data-planes="' + name + '"]')
let tile = 0x55
const cells = Array.from({ length: 8 }, (_, i) => {
  const bit = document.createElement('button')
  bit.type = 'button'
  bit.setAttribute('aria-label', 'Toggle tile bit ' + (7 - i))
  bit.addEventListener('click', async () => {
    await customElements.whenDefined('circt-widget')
    tile ^= 128 >> i
    board.control('tile', tile)
  })
  const index = document.createElement('span')
  const shade = document.createElement('span')
  const measured = document.createElement('span')
  planes('bits').append(bit)
  planes('index').append(index)
  planes('shade').append(shade)
  planes('measured').append(measured)
  return { bit, index, shade, measured }
})

// Both bytes of every row come from the same LD A,n in the test firmware.
// Compare the expected palette result with eight packed framebuffer samples.
function display(byte, palette, firstShades) {
  tile = byte
  cells.forEach(({ bit, index, shade, measured }, i) => {
    const high = (byte >> (7 - i)) & 1
    bit.textContent = high
    bit.setAttribute('aria-pressed', String(!!high))
    index.textContent = high * 3
    shade.dataset.shade = shade.textContent = (palette >> (high * 6)) & 3
    if (firstShades === undefined) measured.textContent = '—'
    else measured.dataset.shade = measured.textContent = (firstShades >> (14 - 2 * i)) & 3
  })
}
display(tile, 0xe6)
board.addEventListener('sample', ({ detail: { pins } }) => display(pins.tileByte, pins.bgpByte, pins.firstShades))
