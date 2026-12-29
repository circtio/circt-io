const set = (name, value) => {
  document.querySelector('[data-store="' + name + '"]').textContent = value
}
document.querySelector('#machine').addEventListener('sample', ({ detail: { ticks, pins: p } }) => {
  set('edge', 'Edge ' + ticks)
  document.querySelector('.rv-protection [data-action=step]').disabled = !!p.halted
  set('byte', p.uartByte ? String.fromCharCode(p.uartByte) : '–')
  set('cause', p.data_page_fault ? p.trap_cause : '–')
  set('outcome', p.uartByte ? 'The UART received a byte'
    : p.faulted ? 'At the trap vector · UART silent'
    : p.data_page_fault ? 'Store blocked at 0x' + p.trap_tval.toString(16)
    : p.data_we ? 'Ready to write' : 'Setting up the store')
  for (const button of document.querySelectorAll('.rv-protection [data-value]')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.value) === p.mapping))
  }
})
