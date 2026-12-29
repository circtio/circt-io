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
  planes('bits').append(bit)
  planes('index').append(index)
  planes('shade').append(shade)
  return { bit, index, shade }
})

// Both bytes of every row come from the same LD A,n in the test firmware.
// Predict the palette lookup here. The widget displays the actual PPU output.
function display(byte, palette) {
  tile = byte
  cells.forEach(({ bit, index, shade }, i) => {
    const high = (byte >> (7 - i)) & 1
    bit.textContent = high
    bit.setAttribute('aria-pressed', String(!!high))
    index.textContent = high * 3
    shade.dataset.shade = shade.textContent = (palette >> (high * 6)) & 3
  })
}
display(tile, 0xe6)
board.addEventListener('sample', ({ detail: { pins } }) => display(pins.tileByte, pins.bgpByte))
