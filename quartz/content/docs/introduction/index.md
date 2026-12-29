---
title: "Hardware development model"
---

A Ruby component defines a circuit's ports, logic and state. A testbench drives its inputs and checks its outputs. The same test vectors can run against the Ruby component and a compiled simulation model.

- [CIRCT overview](./what-is-circt) covers components, compiler inputs and simulation backends.
- [Hardware generation in Ruby](./why-ruby-for-hardware) shows how a width parameter changes a counter's rollover period.
- [Ruby and Verilog interoperability](./circt-vs-traditional-hdl) checks all eight input combinations of a multiplexer before and after export and import.
- [Migrating from RHDL](./migration) maps older APIs to typed modules, MLIR and simulation sessions.

Use the [Ruby workspace](../installation/getting-started) to run the examples locally or inspect [Boolean logic, adders and counters](https://circt.io/blog/series/foundations/) in a browser.
