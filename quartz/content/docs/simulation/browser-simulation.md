---
title: "Browser simulator"
tags:
  - simulation
  - browser
---

Open a prepared board, pause it and follow a value through the design. The simulator runs a model in a worker while the page handles input, rendering and inspection. A full board link starts a fresh machine. An embedded lab's cursor or RAM contents stay in that lab.

## Pick a board

| Runner | Default engine | Other engine choices |
| --- | --- | --- |
| Generic IR | Interpreter | Use for a saved `.rhdp` plan or legacy runtime JSON |
| [CPU8](https://circt.io/simulator/?runner=cpu) | Compiler | Interpreter |
| [MOS 6502](https://circt.io/simulator/?runner=mos6502) | Compiler | Interpreter |
| [Apple II](https://circt.io/simulator/?runner=apple2) | Compiler | Interpreter, Arcilator, Verilator |
| [Game Boy](https://circt.io/simulator/?runner=gameboy) | Verilator | Interpreter, Compiler, Arcilator |
| [RISC-V xv6](https://circt.io/simulator/?runner=riscv) or [Linux](https://circt.io/simulator/?runner=riscv_linux) | Compiler | Interpreter, Arcilator, Verilator |

Compiled engines are tied to a particular design. If a choice is disabled, select an engine offered for that runner. Some builds omit optional operating system images. A missing guest kernel or disk is a separate issue from a missing simulation model.

## Stop at the first interesting edge

1. Open a board and pause it. Use **I/O** for the Apple II display, Game Boy LCD or RISC-V serial console.
2. Open **VCD + Signals**. Add a visible output to the watch list. Enable tracing for the short interval you want to inspect.
3. Step once. Compare the last sampled values with the previous ones. Set a value breakpoint on an address or write-enable signal available on that runner.
4. Run to the breakpoint. Check **Memory** around the observed address, then return to the trace. Save the VCD when you need to review it outside the browser.
5. Open **Schematic** to follow the signal through its parent and child modules. **Components** shows available Ruby or Verilog sources when the build includes source bundles. **Editor** exposes the source workspace.

The worker advances in batches. Pause prevents new batches while the current one can finish. Watches display completed samples. A breakpoint is checked by the worker, so it can find an edge between screen updates. **Cycles/Frame** and **UI Every** control batching and refresh frequency.

## Save the right state

Apple II memory tools support direct writes, raw dumps, saved local dumps and `.rhdlsnap` snapshots. A portable snapshot can include a starting PC. Check the reset vector before restarting from a dump. Game Boy checkpoints include machine state tied to a model and layout. Use a compatible checkpoint for the selected engine. For a short experiment, the [Game Boy guide](../showcase/game-boy-implementation) also has synthetic programs with no external cartridge.

With the native plan engines, tracing can capture live VCD. Arcilator and Verilator expose sampled board pins. Compare sample intervals before inferring the duration of a pulse. The terminal includes runner, memory, watch and breakpoint commands. The optional Ruby terminal needs a cross-origin-isolated host.

## Run the simulator locally

Start from the [workspace bundle](../installation/dev-environment). Install Bun, use the pinned web dependencies and verify the built artifacts before serving them.

```sh
(cd web && bun install --frozen-lockfile)
bundle exec rake web:check
bundle exec rake web:start
```

Use the URL printed by the server. `WEB_WATCH=0` disables live rebuilding. `SKIP_WEB_BUNDLE=1` serves an existing production bundle. If the worker fails to start, verify the selected runner's plan, model ID, WebAssembly binary and guest assets together. A stale build can pair valid files from different revisions. See [desktop packaging](../tools/desktop) for the full verifier and [embedding](../tools/embedding) for a single interactive circuit.
