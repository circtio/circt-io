const fetchPanel = document.querySelector('.gb-fetch')
const scrubber = fetchPanel.querySelector('input')
const phases = fetchPanel.querySelectorAll('.gb-cycles i')
const cycles = fetchPanel.querySelectorAll('.gb-cycles button')

document.querySelector('#machine').addEventListener('sample', ({ detail: { ticks } }) => {
  // Keep the slider on the completed instruction after later bus samples.
  scrubber.value = Math.min(12, ticks)
  phases.forEach((el, i) => el.toggleAttribute('data-done', i < ticks))
  cycles.forEach((el, i) => el.setAttribute('aria-pressed', String(ticks === (i + 1) * 4)))
})
