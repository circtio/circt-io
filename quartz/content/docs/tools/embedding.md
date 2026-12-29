---
title: "Embed a live circuit"
tags:
  - tools
  - browser
  - embedding
---

Add a working circuit to a design review, tutorial or lab handout. Choose a circuit and starting state, then copy the generated HTML into a page you control. The reader needs a browser. The publisher serves the compiled model, worker and simulation runtime.

## Configure the experiment

Try the ALU in **Inspect** view with `a = 127`, `b = 1` and `op = 0`. The signed overflow flag should rise. Change `a` to 255 and compare the carry flag. These are the same two assertions as the [Ruby ALU test](../components/combinational-logic#read-the-arithmetic-flags).

<div data-embed-config></div>

Choose the responsive **custom element** when the host permits a module script. Include the module once per page and repeat the `circt-widget` element for independent experiments. Use the **iframe** option for hosts that accept only a frame. Its generated height is a starting point. Check the narrowest layout you plan to support.

## Views and inputs

| Setting | Effect |
| --- | --- |
| `demo` | Select one of the model IDs below. Each instance owns its own simulation worker. |
| `view` | `compact` is the default. `inspect` adds path, timing and history controls on every demo. `cutaway` is available for Game Boy without a preset. |
| `preset` | Choose a named starting program or scene. Leave it empty for the default. |
| `inputs` | Set comma-separated decimal pin values such as `a=127,b=1,op=0`. Use one entry per pin with no spaces. |
| `loading` | Lazy by default. Choose `eager` for a visible lead example. |

The [v1 catalog](https://circt.io/embed/v1/catalog.json) lists titles, frame heights, presets and numeric input ranges. Each pin entry gives its minimum, maximum and initial value. Unknown pins, duplicate pins, malformed numbers and out-of-range values reject the entire input list. CPU8 accepts custom operands or a drawing preset separately.

## Circuit catalog

| Demo | Experiment and optional presets |
| --- | --- |
| `gates` | Toggle `a` and `b` and compare each Boolean output. |
| `adder` | Add `cin` and select a carry or sum probe. |
| `counter` | Step a four-bit teaching counter through rollover. |
| `register` | Present a byte on `d`. Change `en` and `rst` between edges. |
| `alu` | Drive byte operands, `cin` and one of 16 [opcodes](../components/combinational-logic#read-the-arithmetic-flags). |
| `ram` | Set `addr`, `din` and `we`. Step a write, then inspect a different byte. |
| `pipeline` | Set `example` from 0 through 4 to compare EX/MEM priority, MEM/WB, load-use, redirect and register zero. |
| `cpu` | Add `lhs` and `rhs` one instruction at a time, or run `hash` and `x` drawing programs. |
| `mos6502` | Compare indirect jumps through pointers 254 and 255. Use `absolute` for a direct jump. |
| `apple2` | Follow text stores, or start `keyboard` to observe keyboard echo. |
| `gameboy` | Step LCD frames or use the synthetic `fetch`, `stop` and `stripes` programs for instruction fetch, STOP/wake and LCD stripes. |
| `riscv` | Set signed 12-bit operands and `bit13`, or choose `registers` and `store` to follow writeback and a UART store. |

The unit depends on the experiment. A CPU8 instruction spans several edges. A MOS 6502 read or an Apple II text store represents a different observation point. For a sample's precise unit use the inspection event.

## Host controls and events

The element methods send asynchronous commands. Wait for the responding event before reading a value. Up to the latest 32 commands can queue before startup. Changing `demo`, `view`, `preset` or `inputs` starts a fresh frame. Automatic clocks pause offscreen. Explicit control commands can still run.

| Interface | Contract |
| --- | --- |
| `ready` | Startup has completed. Listen on the individual element. |
| `action` | Request `step`, `run`, `pause` or `reset` on a clocked circuit. |
| `control` | Supply a named control and a scalar value. In Inspect view, `probe` selects a signal by name and `cursor` selects a zero-based history index. Use −1 to return to live. |
| `sample` | New live state. Event detail contains `pins`, `ticks`, `running` and an optional `gate`. |
| `inspect` | Current selection. Event detail contains `signal`, `index`, `pins`, `ticks`, `unit` and `live`. |

A historical index refers to a row in retained history. `ticks` identifies the observation in the demo's own unit. Read `live` to distinguish a pinned row from the current sample. Moving the cursor lets you inspect an old value without rewinding the worker. **Mark** keeps a comparison point, and **Live** follows the latest state again.

## Compare the trace locally

Select **CSV ↓** to download up to 64 retained observations. The first column gives the sample time in the model's unit. The remaining columns are probe names. An empty cell means the pin had no value at that observation. A zero is a measured value. The file includes the whole retained window even when you have selected an earlier sample.

Open the counter below, let it roll over and pause. Save the next script as `check_trace.rb` and run `ruby check_trace.rb circt-counter-trace.csv` beside the download. The script checks that each consecutive clock advances the counter modulo 16. Run it without a filename to try the three sample rows.

<div data-lab="counter"></div>

```ruby
require 'csv'

trace = ARGV.empty? ? "clock,count\n14,14\n15,15\n16,0\n" : File.read(ARGV.first)
rows = CSV.parse(trace, headers: true)
raise 'Expected at least two samples' if rows.size < 2
rows.each_cons(2) do |before, after|
  next unless Integer(after['clock']) == Integer(before['clock']) + 1

  expected = (Integer(before['count']) + 1) % 16
  raise "Unexpected count at clock #{after['clock']}" unless Integer(after['count']) == expected
end
puts "Checked #{rows.size} samples."
```

## Host the bundle yourself

Serve the complete `embed/v1/` tree over HTTPS or localhost. Preserve relative asset paths. For a separate origin, allow the module with CORS, allow the document to frame the publisher and limit script and frame sources to trusted origins. The element checks message origin and source. The worker checks the compiled assets before running them.

From the initialized workspace, `bundle exec ruby web/tools/compile_widgets.rb --check` verifies the circuit models. Run `bun run build:widgets` in `packages/circt-web` for a local bundle. Optional board media has separate distribution requirements. Use only assets you can distribute. For the complete board and memory tools, link to a [fresh simulator](../simulation/browser-simulation) alongside the embed.
