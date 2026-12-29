// Present the decisions already made by the two combinational circuits.
// The ID and EX instructions need their own clocked registers in the CPU.
const action = (name, label, stop = false) => {
  const el = document.querySelector('[data-pipe="' + name + '"]')
  el.textContent = label
  el.toggleAttribute('data-stop', !!stop)
}
document.querySelector('#machine').addEventListener('sample', ({ detail: { pins } }) => {
  const { stall, flush_if_id: redirect, flush_id_ex: bubble } = pins
  action('reason', redirect ? 'Control redirect' : stall ? 'Load-use stall' : 'No stall or flush')
  action('pc', redirect ? 'Redirect' : stall ? 'Hold' : 'Advance', redirect || stall)
  action('if', redirect ? 'Flush' : stall ? 'Hold' : 'Load', redirect || stall)
  action('id', bubble ? 'Bubble' : 'Load', bubble)
  for (const button of document.querySelectorAll('.rv-hazards [data-value]')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.value) === pins.example))
  }
})
