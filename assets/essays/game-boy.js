// Compare LCD shade indices from the two boards before applying any display colors.
const width = 160
const height = 144
const split = 120
const shades = [0xddeda7ff, 0x99bc70ff, 0x486f53ff, 0x16302eff]
const mask = [0xfaf9f5ff, 0x1748d9ff, 0xa95611ff]

function compare({ frame, ticks, neutral, right }) {
  const diff = new Uint8Array(width * height)
  let upper = 0, lower = 0
  let left = width, top = height, lastX = 0, lastY = 0
  for (let i = 0; i < diff.length; i++) {
    if (neutral[i] === right[i]) continue
    const x = i % width
    const y = Math.floor(i / width)
    diff[i] = y < split ? 1 : 2
    if (y < split) upper++
    else lower++
    left = Math.min(left, x)
    top = Math.min(top, y)
    lastX = Math.max(lastX, x)
    lastY = y
  }
  const bounds = upper + lower ? 'Columns ' + left + '–' + lastX + ', rows ' + top + '–' + lastY + '.'
    : 'Both LCDs match at all 23,040 pixels.'
  return { frame, ticks, neutral, right, diff, upper, lower, bounds }
}

function paint(canvas, pixels, palette) {
  const ctx = canvas.getContext('2d')
  if (!pixels) return ctx.clearRect(0, 0, width, height)
  const image = ctx.createImageData(width, height)
  const output = new DataView(image.data.buffer)
  for (let i = 0; i < pixels.length; i++) output.setUint32(i * 4, palette[pixels[i]])
  ctx.putImageData(image, 0, 0)
}

function showComparison(figure) {
  const machine = document.querySelector('#machine')
  const slider = figure.querySelector('input')
  const chart = figure.querySelector('.gb-bars')
  const jumps = figure.querySelectorAll('[data-jump]')
  const run = figure.querySelector('[data-run]')
  const label = (key, text) => { figure.querySelector('[data-' + key + ']').textContent = text }
  const length = Number(slider.max) + 1
  const pairs = new Map()
  const xAt = i => (i + 0.12) / length * 100 + '%'
  let error = ''

  function bar(i, className) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    el.setAttribute('x', xAt(i))
    el.setAttribute('width', 0.76 / length * 100 + '%')
    el.setAttribute('class', className)
    chart.append(el)
    return (y, height) => {
      el.setAttribute('y', y)
      el.setAttribute('height', height)
    }
  }
  const baseline = chart.height.baseVal.value
  bar(0, 'gb-cursor')(0, baseline)
  const cursor = chart.firstElementChild
  const bars = Array.from({ length }, (_, i) => [bar(i, 'gb-lower'), bar(i, 'gb-upper')])

  function plot() {
    const peak = Math.max(1, ...Array.from(pairs.values(), p => p.lower + p.upper))
    const scale = (baseline - 2) / peak
    bars.forEach(([bottom, top], i) => {
      const pair = pairs.get(i)
      const low = (pair?.lower || 0) * scale
      const high = (pair?.upper || 0) * scale
      bottom(baseline - low, low)
      top(baseline - low - high, high)
    })
    label('progress', pairs.size + ' of ' + length + ' frame pairs')
  }

  function inspect(frame) {
    slider.value = frame
    const i = slider.valueAsNumber
    const pair = pairs.get(i)
    cursor.setAttribute('x', xAt(i))
    for (const button of jumps) button.setAttribute('aria-pressed', String(i === Number(button.dataset.jump)))
    for (const canvas of figure.querySelectorAll('canvas')) {
      const key = canvas.dataset.lcd
      paint(canvas, pair?.[key], key === 'diff' ? mask : shades)
    }
    label('offset', '+' + i)
    label('frame', pair ? 'Frame ' + pair.frame : 'Level 1')
    label('total', pair ? (pair.upper + pair.lower) + ' different pixels' : '—')
    label('upper', pair?.upper ?? '—')
    label('lower', pair?.lower ?? '—')
    label('comparison', error || (pair
      ? 'Dot ' + pair.ticks.toLocaleString('en-US') + '. ' + pair.bounds
      : 'Simulating both boards through frame offset +' + i + '…'))
  }

  function fail(message) {
    error = 'Comparison failed. ' + message
    run.disabled = false
    run.textContent = 'Retry'
    inspect(slider.value)
  }

  async function start() {
    if (run.disabled) return
    run.disabled = true
    run.textContent = 'Running…'
    error = ''
    pairs.clear()
    plot()
    inspect(slider.value)
    try {
      await customElements.whenDefined('circt-widget')
      machine.compareFrames()
    } catch (reason) {
      fail(reason.message)
    }
  }

  machine.addEventListener('frameerror', ({ detail }) => fail(detail.message))
  machine.addEventListener('frames', ({ detail }) => {
    pairs.set(detail.offset, compare(detail))
    plot()
    if (detail.offset === slider.valueAsNumber) inspect(detail.offset)
    if (pairs.size === length) {
      run.disabled = false
      run.textContent = 'Run again'
    }
  })

  function select(i) {
    if (!pairs.size && !error) start()
    inspect(i)
  }
  function seek(event) {
    const rect = chart.getBoundingClientRect()
    select(Math.floor((event.clientX - rect.left) / rect.width * length))
  }
  chart.addEventListener('pointerdown', event => {
    if (event.button !== 0) return
    chart.setPointerCapture(event.pointerId)
    seek(event)
  })
  chart.addEventListener('pointermove', event => {
    if (chart.hasPointerCapture(event.pointerId)) seek(event)
  })
  for (const b of jumps) b.addEventListener('click', () => select(b.dataset.jump))
  slider.addEventListener('input', () => select(slider.value))
  run.addEventListener('click', start)

  // Load the two additional machines only when the trace approaches the viewport.
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      observer.disconnect()
      if (!pairs.size && !error) start()
    }, { rootMargin: '300px' })
    observer.observe(figure)
  }
}

document.querySelectorAll('.gb-difference').forEach(showComparison)
