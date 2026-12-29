---
title: "Circuit embeds"
tags:
  - tools
  - browser
  - embedding
---

Embed a compiled model in a design review or documentation page. Each circuit runs in a browser worker. The host can set inputs, request a trace and run the model’s tests.

## Configure an embed

Select **8-bit ALU** and **Inspect · schematic and waveforms**. Keep the initial inputs `a=127,b=1,op=0,cin=0` and select **Preview circuit**. The circuit computes an eight-bit addition with no carry input.

<div data-embed-config></div>

In the preview, open **Probes**, add `negative` and `zero`, then select **Apply**. Change **A** to 255 inside the running circuit to retain both input vectors. Changing the initial inputs in the form starts a new simulation.

| Addition | `result` | `overflow` | `cout` | `negative` | `zero` |
| --- | --- | --- | --- | --- | --- |
| 127 + 1 | `0x80` | 1 | 0 | 1 | 0 |
| 255 + 1 | `0x00` | 0 | 1 | 0 | 1 |

The first sum exceeds the signed byte range. The second requires a ninth bit for the unsigned result. Select the `overflow` wire and compare both samples with the [Ruby ALU test](../components/combinational-logic#read-the-arithmetic-flags).

**Copy HTML** includes the initial inputs, visible probes and selected signal. Opening that HTML starts a new simulation. Use **CSV** inside the circuit to save measurements from the current run.

For **Custom element**, include the module once and add a `circt-widget` per instance. Use **iframe** if the host restricts scripts. Check the frame height at the narrowest supported width.

## Views and inputs

| Setting | Effect |
| --- | --- |
| `demo` | Select one of the model IDs below. Each instance owns its own simulation worker. |
| `view` | `compact` is the default. `inspect` links the schematic to Waveforms, Trace and Tests. `cutaway` is available for Game Boy without a preset. |
| `preset` | Choose a named starting program or scene. Leave it empty for the default. |
| `checkpoint` | Load an execution point in one of the six program presets below. The checkpoint defines the default inputs, time and probes. |
| `tick` | Override the execution time with a nonnegative decimal integer in the program’s own time unit. |
| `inputs` | Set comma-separated decimal pin values such as `a=127,b=1,op=0`. Use one entry per pin with no spaces. |
| `probes` | In Inspect view, set the ordered signal IDs visible in the drawing and waveform. Choose one to eight unique IDs from the circuit's list. The gate, full adder and counter have fixed layouts. |
| `probe` | Highlight a signal on both sides. With a custom group, use an ID in that group. The first ID is selected if this setting is omitted. |
| `loading` | Lazy by default. Choose `eager` to load immediately. |

The [v1 catalog](https://circt.io/embed/v1/catalog.json) lists probe IDs, titles, frame heights, presets and input ranges. Each default input entry gives its minimum, maximum and initial value. The `programs` array describes program-specific controls, including choice IDs, limits and checkpoint definitions. Unknown pins, duplicate pins, malformed numbers and out-of-range values reject the entire input list.

For a CPU8 store, start with the three signals the memory interface needs. Select `mem_write_en` to find the clock on which the CPU presents the write.

```html
<script type="module" src="https://circt.io/embed/v1/embed.js"></script>
<circt-widget demo="cpu" view="inspect"
  probes="mem_addr,mem_write_en,mem_data_out"
  probe="mem_write_en"></circt-widget>
```

Enter `1` and select **Run until** twice. At clock 7 the CPU presents `0x05` at address `0x000E`. At clock 18 it presents `0x08` at `0x000F`. The next edge commits each store. See [CPU8 instruction timing](../showcase/8bit-cpu) for the instruction sequence.

## Reproduce a chapter checkpoint

Choose the circuit and program in the builder above, then select a checkpoint. Each widget starts from reset, loads the same program image as the downloadable Ruby experiment and simulates to the selected time. Choose **Inspect** to see the measured connections, waveform lanes and most recent 64 samples. The worker reads hardware pins directly. Additional readings such as a memory cell or transmitted byte count come from the board’s memory or I/O interface.

| Demo | Preset | Checkpoint | Observation |
| --- | --- | --- | --- |
| `cpu` | `wrap` | `sum` | [Clock 3](https://circt.io/blog/full-adder/), a 16-bit address wraps to zero. |
| `cpu` | `checksum` | `store` | [Clock 32](https://circt.io/blog/cpu8/), the CPU requests a zero write. |
| `mos6502` | `checksum` | `indexed` | [Clock 23](https://circt.io/blog/mos-6502-addressing/), an indexed read crosses a page. |
| `apple2` | `echo` | `write` | [Master tick 564](https://circt.io/blog/apple-ii-bus/), a key reaches text RAM. |
| `gameboy` | `palette` | `joypad` | [LCD dot 66115](https://circt.io/blog/game-boy-joypad/), the CPU reads the direction row. |
| `riscv` | `echo` | `transmit` | [Clock 14](https://circt.io/blog/risc-v-transmit/), the data bus addresses the UART. |

```html
<circt-widget demo="riscv" preset="echo" view="inspect"
  checkpoint="transmit" inputs="byte=0"></circt-widget>
```

The UART write data is zero. An idle bus could show the same value. Check that `data_we` is high and `data_addr` is `0x10000000`. Select **Step**. At clock 15 the TX count increases from zero to one. The transferred byte was NUL. Select **Back**, change **First byte** to `0x41` and repeat. The same store transfers A.

Editing a stimulus restarts the hardware and returns to the current time or the end of the new workload, whichever comes first. Changing the numbered checkpoint also replaces the probe group. **Reset** returns to the default program at time zero. **Restore** returns to the initial checkpoint with its input, probe and time overrides. Use **Embed** inside the program to share the current experiment. The builder’s **Copy HTML** uses the form’s initial values.

The chapter’s **Assertions** table lets you change expected values and compare them with the live sample at that chapter’s time. Moving off the checkpoint suspends the comparison. **Tests** runs reference inputs on another instance, even after you edit a live input.

## Inspect signals and run tests

### Select a wire and a clock

Click a wire or select the signal under **Probe**. With a keyboard, tab to the wire’s **Inspect** control and press Enter. The schematic and waveform highlight the same signal. **Ruby** opens its implementation. Direct probe buttons on live values such as the CPU8 accumulator return to the latest sample.

- **Waveforms** opens first. Select a cell to set the signal and time. Selecting a lane label keeps the current time.
- **Trace** lists the newest sample first. Select a time in the first column, then select a column heading to inspect another signal at that time.
- The history slider moves one observation at a time. **Previous change** and **Next change** skip to a different reading on the selected signal. **Mark** retains the current sample for comparison. **Clear** removes the mark.
- Choosing a sample pauses the simulation. The schematic shows the values at that sample. **Live** follows the newest sample. **Step** advances the live machine from its current state.

Read the timestamp in the circuit’s unit. The default Apple II samples text RAM writes, which can be many clocks apart. The default MOS 6502 uses bus reads. Their book programs sample individual master ticks and processor clocks respectively. Game Boy uses LCD dots. Combinational circuits use input vectors.

### Change the probe set

Where available, **Probes** pauses playback and opens **Schematic probes**. For longer lists, filter by signal ID, description, HDL net or module. Filtering keeps your selections. Select one to eight signals and choose **Apply** to update the drawing, waveform lanes and trace columns. At eight, clear a checkbox before adding another signal. **Defaults** restores the preset’s choices in the dialog. Select **Apply** to keep them or **Cancel** to discard changes.

The schematic and waveform sit side by side when the embed is at least 790 pixels wide. In a documentation lab, choose **Expand circuit** to use the available screen width without resetting the machine or its trace. On narrow screens the waveform sits immediately below the schematic. **Schematic** collapses or expands the drawing.

Processor and board diagrams show one connection per probe. A slash marks a bus and its width in bits. The readout includes the HDL net name when it differs from the probe ID. A dashed wire indicates a missing sample. **Hex** and **Dec** switch the display of buses wider than four bits.

| Probe | Connection or sampling point |
| --- | --- |
| CPU8 `acc_out` | The accumulator drives the eight-bit ALU input from `acc.q` to `alu.a`. |
| Apple II `byte` | The CPU drives the eight-bit net `d` from `cpu.do_out`. |
| MOS 6502 `addr`, `nextAddr` | Both read the same 16-bit address pin. `addr` captures the completed read address before the edge and `nextAddr` captures the next address after it. |

The smaller circuits use gate or component symbols. In the full adder, select **Truth table**, choose `a=1, b=0, cin=1` and return to **Circuit**. Probe the final OR gate to see `generate_bit = 0` and `carry_in_bit = 1` produce `cout = 1`. On the counter, register and RAM, a triangle marks the rising clock edge. The ALU settles when its inputs change.

### Check a measured value

In **Waveforms** or **Trace**, enter an unsigned value in decimal, hex (`0x`) or binary (`0b`). **Check** compares it with the selected pin at the cursor. For clocked models, **Run until** resumes the live model and stops on the next match, a halt or the 64-sample limit. Run it again to find the next match.

Opening **Tests** for the first time runs the preset’s built-in checks automatically. Failed checks appear first with the expected and observed values. Select **Run tests** to repeat the suite. Each run uses a fresh model in an isolated worker and preserves the live state and trace.

## Circuit catalog

| Demo | Experiment and optional presets |
| --- | --- |
| `gates` | Toggle `a` and `b` and compare each Boolean output. |
| `adder` | Add `cin` and select a carry or sum probe. |
| `counter` | Step a four-bit counter through rollover. |
| `register` | Present a byte on `d`. Change `en` and `rst` between edges. |
| `alu` | Drive byte operands, `cin` and one of 16 [opcodes](../components/combinational-logic#read-the-arithmetic-flags). |
| `ram` | Set `addr`, `din` and `we`. Step a write, then inspect a different byte. |
| `pipeline` | Set `example` from 0 through 4 to compare EX/MEM priority, MEM/WB, load-use, redirect and register zero. |
| `cpu` | Add `lhs` and `rhs` one instruction at a time, or run `hash` and `x` drawing programs. |
| `mos6502` | Compare indirect jumps through pointers 254 and 255. Use `absolute` for a direct jump. |
| `apple2` | Follow text stores, or start `keyboard` to observe keyboard echo. |
| `gameboy` | Step LCD frames or use the synthetic `fetch`, `stop` and `stripes` programs for instruction fetch, STOP/wake and LCD stripes. |
| `riscv` | Set signed 12-bit operands and `bit13`, or choose `registers` and `store` to follow writeback and a UART store. |

## Host controls and events

Commands are asynchronous. Listen for events on each element and read `event.detail`. The last 32 commands can queue before `ready`. Automatic clocks pause offscreen. Explicit commands still run.

Changing `demo`, `view`, `preset`, `checkpoint`, `tick`, `inputs`, `probes` or `probe` on the custom element replaces its frame and clears the trace. To select a different signal on a running ALU, use `control('probe', 'overflow')`. This preserves the current inputs and sample history.

| Interface | Contract |
| --- | --- |
| `ready` | Startup has completed. |
| `action(name)` | Request `step`, `run`, `pause` or `reset` on a clocked circuit. The six program presets also support `back` and `restore`. |
| `control('checkpoint', id)` | On a program preset, load a named execution point. Use `control('seek', tick)` for a specific time and `control('byte', 65)` to change a RISC-V echo input. |
| `control(name, value)` | Set a scalar control. In Inspect view, `probe` selects a pin by probe ID. `cursor` selects a retained row, starting at zero for the oldest, or `-1` for live data. |
| `sample` | New live state. Event detail contains `pins`, `ticks`, `running` and an optional `gate`. |
| `inspect` | Current selection. Event detail contains `signal`, `index`, `pins`, `ticks`, `unit`, `live` and the optional comma-separated `probes` list. |

Host methods can pause on a pin value, subscribe to samples or run independent checks.

- `runUntil(signal, expected)` sets a one-shot breakpoint on a clocked model in `view="inspect"`. Supply an unsigned integer that fits the pin. Check the resulting `sample` for a match. On [CPU8](../showcase/8bit-cpu), `runUntil('mem_addr', 15)` stops at clock 18 with `mem_write_en = 1`.
- `requestTrace()` in `view="inspect"` emits `trace` immediately and after each new sample. Each event contains `unit` and `rows` of `ticks` and `pins`. Use `ticks` for sample time and the `inspect` event’s `index` for position in the retained window.
- `runTests()` runs the preset’s cases in isolation. The `testresult` event reports `passed`, `total` and `results`. Each result contains `label`, `signal`, `ticks`, `expected` and `actual`. A `testerror` event carries a `message` if execution fails.
- `compareFrames()` on the default Game Boy model compares idle and right-button input from the same checkpoint. Each `frames` event contains `offset`, `frame`, `ticks` and two pixel arrays, `neutral` and `right`. The comparison covers frames 801–831 and requires the board media. Listen for `frameerror` if replay fails.

## Verify a CSV trace in Ruby

In **Waveforms** or **Trace**, select **CSV** to export up to 64 samples, including rows after the cursor. The first column gives the time in the model’s unit. The remaining columns include available probes outside the visible set. A blank cell indicates missing data. Zero is a measured value.

In **Tests**, **CSV** exports one row per assertion. For example, `circt-riscv-tests.csv` has the columns `case,clock,signal,expected,actual,passed`. The time column uses the model’s unit.

Select **Open live circuit**. The four-bit counter feeds Q through an incrementer back to D. Select the Q wire to probe `count`, enter `15` and choose **Run until**. At clock 15, select **Mark**, then **Live** and **Step**. The register wraps from 15 to 0 at clock 16. Select **Trace** to compare the two clocks, then **CSV** to export the samples.

<div data-lab="counter"></div>

Save the script as `check_trace.rb` and run `ruby check_trace.rb circt-counter-trace.csv` to verify consecutive clocks modulo 16. Without a filename, the script checks the three inline samples.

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

## Self-hosting

Serve the complete `embed/v1/` tree over HTTPS or localhost. Preserve relative asset paths. For a separate origin, allow the module with CORS, allow the document to frame the publisher and limit script and frame sources to trusted origins. The element checks message origin and source. The worker checks the compiled assets before running them.

From the initialized workspace, `bundle exec ruby web/tools/compile_widgets.rb --check` verifies the circuit models, Ruby source references and schematic connections. Run `bun run build:widgets` in `packages/circt-web` for a local bundle. Optional board media has separate distribution requirements. Use only assets you can distribute. The [full simulator](../simulation/browser-simulation) provides board and memory tools.
