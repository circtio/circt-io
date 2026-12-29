---
title: "Simulation"
tags:
  - simulation
---

Use the Ruby interpreter to test a component directly. Compile the design to compare signal values across engines, inspect a gate netlist or run a complete board.

| Task | Method |
| --- | --- |
| Verify combinational logic | Run [input vectors](../basics/testing-with-rspec) against the Ruby component |
| Check register timing | [Evaluate and commit](./rtl-simulation) each clock transition |
| Compare a synthesized netlist with RTL | Run [gate-level simulation](./gate-level-simulation) over multiple vectors in parallel |
| Locate a bus transaction | Inspect [browser traces](./browser-simulation) or set a [breakpoint](../tools/debugging) |
| Measure execution time | Separate setup costs from [steady-state simulation](./performance-tuning) |

The [CPU8 regression](../showcase/8bit-cpu) checks a six-instruction program. Use the [CPU8 simulator](https://circt.io/simulator/?runner=cpu) to inspect the individual bus cycles.
