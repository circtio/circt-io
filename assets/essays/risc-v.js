// Every panel listens to the same CPU. The page formats the sampled words.
// The branch output, next address, memory write and serial byte come from Wasm.
const core = document.querySelector('circt-widget#machine[demo="riscv"]')
if (core) {
  const essay = core.closest('.essay') || document
  const flip = essay.querySelector('.rv-toggle')
  const slider = essay.querySelector('#rv-left')
  const step = essay.querySelector('.rv-bus button')
  const row = essay.querySelector('.rv-bits')
  const labels = new Map()
  for (const element of essay.querySelectorAll('[data-rv]')) {
    const name = element.dataset.rv
    if (!labels.has(name)) labels.set(name, [])
    labels.get(name).push(element)
  }
  const show = (name, value) => {
    for (const el of labels.get(name)) el.textContent = String(value)
  }
  const hex = (value, digits = 8) => '0x' + value.toString(16).padStart(digits, '0')
  const number = value => value.toLocaleString('en-US').replace('-', '−')
  const cells = Array.from({ length: 32 }, (_, i) => {
    if (i % 8 === 0) row.append(document.createElement('span'))
    const bit = document.createElement('i')
    row.lastElementChild.append(bit)
    return bit
  })
  const register = value => {
    const top = value & 0x80000000
    cells.forEach((cell, i) => cell.toggleAttribute('data-on', !!(value & (1 << (31 - i)))))
    show('reg', hex(value))
    show('low', number(value & 0x7fffffff))
    show('signed-weight', number(top))
    show('unsigned-weight', number(top >>> 0))
    show('signed', number(value | 0))
    show('unsigned', number(value))
  }

  // The initial HTML describes the default register at the first breakpoint.
  register(0xffffffff)
  flip.addEventListener('click', () => {
    const bit = Number(flip.getAttribute('aria-pressed') !== 'true')
    core.control('bit13', bit)
  })
  core.addEventListener('sample', ({ detail: { pins, ticks } }) => {
    const { lhs, debug_x10, debug_x11, branchSeen, data_we, uartByte } = pins
    const bit13 = branchSeen ? (pins.funct3 >> 1) & 1 : pins.bit13
    const interpret = value => number(bit13 ? value : value | 0)
    flip.setAttribute('aria-pressed', String(!!bit13))
    show('bit', bit13)
    show('op', bit13 ? 'BLTU' : 'BLT')
    show('word', branchSeen ? hex(pins.branchWord) : 'Waiting for branch')
    show('taken', branchSeen ? pins.taken : '—')
    show('next', branchSeen ? hex(pins.afterBranch) : '—')
    show('comparison', branchSeen ? interpret(debug_x10) + ' < ' + interpret(debug_x11) : 'pending decode')

    // The main widget accepts all 12-bit constants. Keep the fine control
    // around zero while also representing any larger value typed there.
    slider.min = String(Math.min(-8, lhs))
    slider.max = String(Math.max(8, lhs))
    slider.value = String(lhs)
    show('lhs', number(lhs))
    register(debug_x10)

    show('edge', ticks)
    show('we', data_we)
    show('address', data_we ? hex(pins.data_addr) : '—')
    show('byte', data_we ? hex(pins.data_wdata & 255, 2) : '—')
    show('serial', uartByte ? String.fromCharCode(uartByte) : '—')
    step.disabled = !!pins.halted
  })
}
