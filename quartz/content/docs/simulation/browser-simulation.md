---
title: "Browser simulator"
tags:
  - simulation
  - browser
---

The [browser simulator](https://circt.io/simulator/) starts with the Apple II in **I/O**. Each board runs in a worker while the browser handles input, rendering and signal inspection. Opening a board starts a fresh machine. An [embedded circuit](../tools/embedding) keeps its own RAM and trace history.

## Runner controls and settings

Choose a runner in the header and select **Load**. **Run**, **Pause**, **Step** and **Reset** control the active model. The header reports the execution state and cycle count. Open **Terminal** and enter `help` for commands that control the runner, memory, watches and breakpoints.

The icon next to **CIRCT** opens **Settings**. Select a **Backend**, configure the **Clock** and **Step size**, or change the **Theme**. Dark is the default. The browser remembers a switch to Light. On narrow screens, **Escape** closes the settings drawer.

With the tab bar focused, use the left and right arrow keys to switch views. **Home** selects **I/O** and **End** selects **Editor**.

## Supported runners and engines

| Runner | Default engine | Other engine choices |
| --- | --- | --- |
| Generic IR | Interpreter | Use for a saved `.rhdp` plan or legacy runtime JSON |
| [CPU8](https://circt.io/simulator/?runner=cpu) | Compiler | Interpreter |
| [MOS 6502](https://circt.io/simulator/?runner=mos6502) | Compiler | Interpreter |
| [Apple II](https://circt.io/simulator/?runner=apple2) | Compiler | Interpreter, Arcilator, Verilator |
| [Game Boy](https://circt.io/simulator/?runner=gameboy) | Verilator | Interpreter, Compiler, Arcilator |
| [RISC-V xv6](https://circt.io/simulator/?runner=riscv) or [Linux](https://circt.io/simulator/?runner=riscv_linux) | Compiler | Interpreter, Arcilator, Verilator |

Compiled engines are tied to a particular design. If a choice is disabled, select an engine offered for that runner. Some builds omit optional operating system images. A missing guest kernel or disk is a separate issue from a missing simulation model.

## Breakpoints and signal traces

### Trace a 6502 store and instruction fetch

Open a fresh [Apple II runner](https://circt.io/simulator/?runner=apple2) with **Compiler (AOT)** and the bundled RAM image. In **Waveforms**, add `cpu_addr` and `cpu_we` to **Watches**. Under **Breakpoints**, enter `pc_debug` and `0xB7EF`, then choose **Add**. Start recording in **Trace settings** and choose **Run**.

The CPU stops at cycle 65. **Memory** shows `LDA $C062` at the program counter while the preceding `STA $46` drives the CPU bus. At this sample `cpu_addr` is `0x0046` and `cpu_we` is high. The shared RAM's `ram_we` is low because the [Apple II memory controller](../showcase/apple-ii-system) gates writes by clock phase.

Find `pc_debug` in **Schematic** and choose **Step** once. At cycle 66 the PC remains at `0xB7EF`, `cpu_addr` changes to `0xB7EF` and `cpu_we` drops to zero for the opcode read.

### Stop the Game Boy after one dot

The [Game Boy runner](https://circt.io/simulator/?runner=gameboy) exposes the active-low `joystick` input. With all eight buttons released, the circuit reads `0xff` (255). Use that state to verify that a breakpoint can stop a batch after one dot.

1. Pause the board, release all buttons and note the cycle count. In **I/O**, locate `joystick` under **Runner signals**.
2. Open **Waveforms**. Under **Watches**, type part of the name to filter the suggestions. Select `joystick` and press **Enter** or choose **Add**. **Watch values** shows the last completed sample.
3. Under **Breakpoints**, enter `joystick` and the target value `255`, then choose **Add**.
4. Select **Trace settings** and choose **Start** under **Trace**. Choose **Run**. The worker checks the input after the next dot and pauses. The cycle count should increase by one.
5. Choose **Stop** and **Save VCD** to download the recording. Remove the breakpoint before continuing. **Clear** discards the recording.

The worker checks breakpoints during execution, so it can stop between screen refreshes. **Cycles per frame** limits the batch size and **UI interval (cycles)** controls refresh frequency. **Pause** prevents new batches while the current batch finishes.

## Schematic navigation

In **Components**, select a module in the hierarchy to see its signals and available Ruby or Verilog source. In **Schematic**, enter a module or signal name in the search field and select **Find**.

Select a wire or pin to highlight its route and inspect the bus width and current value. Selecting a routed name in **Live Signals** centers its wire. **Center** returns to the selection. **Start trace** enables wire activity during a step or run. **Stop trace** restores static colors.

Double-click a child module or select it and choose **Open module**. Use **Up** to return to the parent and **Top** to return to the root. Drag to pan, use the mouse wheel or pinch to zoom, or move through a large diagram with the overview at the lower right.

| Action | Shortcut with the schematic focused |
| --- | --- |
| Pan | Arrow keys |
| Zoom | `+` or `-` |
| Fit the entire diagram | `F` |
| Reset the view | `0` |
| Open the selected child module | **Enter** |
| Clear the selection | **Escape** |

The schematic toolbar’s **Reset** restores the initial viewport. The **Reset** control in the main header resets the machine.

## Memory dumps and checkpoints

In **Memory** on Apple II, **Save dump** exports RAM and stores a local copy. **Download snapshot** saves a portable `.rhdlsnap` file that can include a starting PC. Use **Load dump or snapshot** to restore either file. Check the reset vector before restarting from a dump.

Game Boy checkpoints include machine state tied to a model and layout. Use a compatible checkpoint for the selected engine. The [Game Boy guide](../showcase/game-boy-implementation) includes synthetic programs that run without an external cartridge.

With the native plan engines, tracing can capture live VCD. Arcilator and Verilator expose sampled board pins. Compare sample intervals before inferring the duration of a pulse. The terminal includes runner, memory, watch and breakpoint commands. Ruby execution requires a cross-origin-isolated browser. The hosted simulator enables isolation with a service worker.

## Run the simulator locally

Start from the [workspace bundle](../installation/dev-environment). Install Bun, use the pinned web dependencies and verify the built artifacts before serving them.

```sh
(cd web && bun install --frozen-lockfile)
bundle exec rake web:check
bundle exec rake web:start
```

Use the URL printed by the server. `WEB_WATCH=0` disables live rebuilding. `SKIP_WEB_BUNDLE=1` serves an existing production bundle. If the worker fails to start, verify the selected runner's plan, model ID, WebAssembly binary and guest assets together. A stale build can pair valid files from different revisions. See [desktop packaging](../tools/desktop) for the full verifier and [embedding](../tools/embedding) for a single interactive circuit.

## Run a Ruby regression in the editor

Open the [half-adder exercise](https://circt.io/simulator/?example=half-adder) or select **Editor** and **Half-adder regression**. Run the starter design with **Run tests**. For the input pair `11`, inspect the sum and carry in the waveform. Replace `a | b` with `a ^ b` and repeat the test. All four pairs should pass.

Each execution evaluates the Ruby component in a fresh mruby worker. The toolbar clock and VCD trace belong to the loaded board. Switch back to **Ruby workspace** for Vim and the interactive terminal. For a local truth table check, see [Test a library half adder](../installation/ruby-sdk#test-a-library-half-adder).
