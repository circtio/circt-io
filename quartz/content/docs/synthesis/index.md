---
title: "Export and synthesis"
tags:
  - synthesis
  - compiler
---

There are two useful outputs from a verified design. **Verilog** carries a module into a larger HDL project or device toolchain. A **gate netlist** exposes the Boolean network and state cells for inspection and simulation. Pick the output according to who consumes it.

| Goal | Path |
| --- | --- |
| Hand a module to another team | [Verilog export](./verilog-export) and a pin-level test |
| Reuse an HDL block or generate editable Ruby | [Import and regeneration](./legacy-ip-integration) |
| Inspect gates, nets and flip-flops | [Gate synthesis](./gate-synthesis) and [parallel simulation](../simulation/gate-level-simulation) |
| Put a design on a board | [FPGA workflow](./fpga-workflows), constraints and timing analysis |

All four paths begin with the [pinned compiler](../installation/dev-environment). Check [test vectors](../basics/testing-with-rspec) before changing representations. A compiler accepting a module establishes that the input is well formed. A passing test establishes how it behaves for the applied inputs.
