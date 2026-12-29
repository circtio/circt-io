---
title: "Systems and processors"
tags:
  - showcase
  - examples
---

Start with a byte in an accumulator. Follow it through a memory write, a video controller or a serial port. These guides identify the Ruby entry points, the signals that explain a result and the smallest experiment you can run locally. The linked series walk through the implementations in detail.

## Handwritten hardware

| System | What to inspect | Walkthrough |
| --- | --- | --- |
| [CPU8](./8bit-cpu) | Instruction decoder, accumulator and memory writeback | [Build the processor](https://circt.io/blog/series/cpu8/) |
| [MOS 6502](./building-a-6502) | Bus reads, addressing modes and the indirect jump at a page boundary | [Trace the core](https://circt.io/blog/series/mos-6502/) |
| [Apple II](./apple-ii-system) | Keyboard, CPU, interleaved text memory and character ROM | [Connect the machine](https://circt.io/blog/series/apple-ii/) |
| [Game Boy](./game-boy-implementation) | Clock enables, SM83, tile data, LCD and joypad wake-up | [Explore the handheld](https://circt.io/blog/series/game-boy/) |
| [RISC-V](./risc-v-rv32i) | Branches, pipeline hazards, address translation, UART and guest operating systems | [Boot a system](https://circt.io/blog/series/risc-v/) |

New to hardware? Begin with [gates, adders and state](https://circt.io/blog/series/foundations/) and work up to the first processor. The [Ruby SDK](../installation/ruby-sdk) loads one board at a time. The [simulator](../simulation/browser-simulation) opens prepared models for these five systems.

## Imported reference designs

[AO486](./ao486) exercises x86 CPU import and bounded comparison against reference RTL. [SPARC64](./sparc64) stages a W1 system and runs two physical cores against shared RAM. Both paths start with third-party source trees. Use [Import and regeneration](../synthesis/legacy-ip-integration) to understand the distinction between verifying a module, generating Ruby and proving behavior for a workload.
