---
title: "Simulation"
tags:
  - simulation
---

Choose the fastest way to answer the question in front of you. Finding an incorrect truth table rarely needs a complete board. A boot failure often does.

| Question | Starting point |
| --- | --- |
| Does the Ruby component implement its contract? | [Run test vectors](../basics/testing-with-rspec) with the reference interpreter |
| Do the registers update on the right edge? | [RTL sessions](./rtl-simulation) with a reset, steps and a waveform |
| Does the lowered network still agree? | [Gate simulation](./gate-level-simulation) over several inputs at once |
| Where did this byte come from? | [Browser simulation](./browser-simulation), breakpoints and [debugging](../tools/debugging) |
| Where does simulation time go? | [Performance tuning](./performance-tuning) |

For an end-to-end experiment, [step CPU8](../showcase/8bit-cpu) to see one instruction take several clocks. Then open [a fresh CPU8 board](https://circt.io/simulator/?runner=cpu) and inspect its signals.
