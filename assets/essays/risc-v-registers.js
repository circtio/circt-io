const core = document.querySelector('circt-widget#machine')
const hex = word => '0x' + (word >>> 0).toString(16).padStart(8, '0')
const panel = document.querySelector('.rv-immediate')
const show = (key, value) => { panel.querySelector('[data-reg="' + key + '"]').textContent = value }
let operand = -1

const bits = Array.from({ length: 12 }, (_, index) => {
  const bit = 11 - index
  const button = document.createElement('button')
  button.type = 'button'
  button.setAttribute('aria-label', 'Toggle immediate bit ' + bit)
  button.addEventListener('click', async () => {
    await customElements.whenDefined('circt-widget')
    const field = (operand ^ (1 << bit)) & 0xfff
    operand = field & 0x800 ? field - 4096 : field
    core.control('lhs', operand)
  })
  panel.querySelector('.rv-immediate-inputs').append(button)
  return button
})
const extended = Array.from({ length: 32 }, () => {
  const cell = document.createElement('span')
  panel.querySelector('.rv-sign-grid').append(cell)
  return cell
})

function render({ lhs, debug_x10, reg_write_final, rd, imm }, ticks) {
  operand = lhs
  show('lhs', lhs)
  show('word', hex(lhs))
  show('stored', hex(debug_x10))
  show('destination', reg_write_final ? rd ? 'x' + rd : 'x0 · ignored' : 'None')
  bits.forEach((button, i) => {
    const level = (lhs >> (11 - i)) & 1
    button.setAttribute('aria-pressed', String(!!level))
    button.textContent = level
  })
  // The first ADDI is the only writer of x10. After the first edge the
  // immediate decoder belongs to a different instruction.
  const observed = ticks === 0 ? imm : debug_x10
  extended.forEach((cell, i) => cell.toggleAttribute('data-high', !!(observed & (1 << (31 - i)))))
}
core.addEventListener('sample', ({ detail: { pins, ticks } }) => render(pins, ticks))
