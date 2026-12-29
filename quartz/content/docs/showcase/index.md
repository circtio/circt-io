---
title: "Systems and processors"
tags:
  - showcase
  - examples
---

The [Ruby examples](https://github.com/circtio/circt-rb-examples) include five handwritten processor and system designs. Each guide pairs a browser trace with a local Ruby test and links to the component source. The implementation series cover instruction decoding, memory transactions and peripheral timing.

## Handwritten Ruby designs

| System | Signals and behavior | Implementation series |
| --- | --- | --- |
| [CPU8](./8bit-cpu) | Instruction decoder, accumulator and memory writeback | [CPU8 execution](https://circt.io/blog/series/cpu8/) |
| [MOS 6502](./building-a-6502) | Bus reads, addressing modes and the indirect jump at a page boundary | [6502 bus cycles](https://circt.io/blog/series/mos-6502/) |
| [Apple II](./apple-ii-system) | Keyboard, CPU, interleaved text memory and character ROM | [Apple II memory and I/O](https://circt.io/blog/series/apple-ii/) |
| [Game Boy](./game-boy-implementation) | Clock enables, SM83, tile data, LCD and joypad wake-up | [Game Boy CPU and display](https://circt.io/blog/series/game-boy/) |
| [RISC-V](./risc-v-rv32i) | Branches, pipeline hazards, address translation, UART and guest operating systems | [RISC-V execution and boot](https://circt.io/blog/series/risc-v/) |

The [logic and state series](https://circt.io/blog/series/foundations/) covers the gates, adders and registers used in these systems. Load an individual board with the [Ruby SDK](../installation/ruby-sdk) or open a precompiled model in the [browser simulator](../simulation/browser-simulation).

## Imported reference designs

[AO486](./ao486) exercises x86 CPU import and bounded comparison against reference RTL. [SPARC64](./sparc64) stages a W1 system and runs two physical cores against shared RAM. Both use third-party HDL as input. The [HDL import guide](../synthesis/legacy-ip-integration) covers module verification and Ruby generation. Compare imported behavior with the reference on a specified workload.
