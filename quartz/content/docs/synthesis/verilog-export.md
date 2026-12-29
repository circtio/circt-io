---
title: "Verilog export"
tags:
  - synthesis
  - verilog
  - ruby
---

A useful export has a stable top symbol, the expected pin widths and a test that runs against both sides of the handoff. The compiler can emit a hierarchy from a Ruby class, a loaded instance or an already verified design.

## Export a library part

From the [configured workspace](../installation/dev-environment), choose a fresh output directory and override the top name. The CLI accepts Verilog as the export language.

```sh
bundle exec circt export --lang verilog --top Acc --out build/counter CIRCT::HDL::Counter
```

Inspect `build/counter/Acc.v`. Look for `module Acc`, the eight-bit `d` and `q` pins, and the sensitivity list containing both `posedge clk` and `posedge rst`. The library counter has an asynchronous reset. The [register tutorial](../installation/first-circuit) requests synchronous reset and should have only the clock edge in its event control.

## Export from Ruby

Run this program with `bundle exec ruby export.rb`. It creates `build/half/Half.v`, then reimports it to check that the pin contract survived. The Verilog importer needs `circt-verilog` on the tool path.

<!-- test:compiled -->
```ruby
require 'fileutils'
require 'circt/components'
require 'circt/core'

design = CIRCT.compile(CIRCT::HDL::HalfAdder, frontend: :ruby, top: 'Half')
FileUtils.mkdir_p('build/half')
path = 'build/half/Half.v'
File.write(path, CIRCT::Codegen.verilog(design))

copy = CIRCT.compile(path, frontend: :verilog, top: 'Half')
interface = ->(d) { d.interface.map { |p| [p.name, p.direction, p.width] }.sort }
raise 'port mismatch' unless interface.call(copy) == interface.call(design)
puts File.read(path)
```

The test checks shape. Use all four pairs of input bits to verify the truth table. The [import guide](./legacy-ip-integration) demonstrates that second check.

## Choose an API

| Method | Use |
| --- | --- |
| `CIRCT::Codegen.verilog(design)` | Export the exact design already inspected or tested |
| `ComponentClass.to_verilog(top_name: 'Top')` | Export directly from a component class |
| `ComponentClass.to_verilog_hierarchy(top_name: 'Top')` | Request the class hierarchy explicitly |
| `ComponentClass.to_mlir_hierarchy(top_name: 'Top')` | Inspect the intermediate hardware unit |
| `ComponentClass.to_firrtl_hierarchy(top_name: 'Top')` | Generate FIRRTL through the Ruby projection for a compatible downstream consumer |

`circt export --all --scope lib` selects the component library. Other batch scopes are `examples` and `all`. Use `--tool` and repeated `--tool-arg` settings for the external exporter. Record those options beside the top, workspace revision and compiler version. For a physical board continue to [constraints and timing](./fpga-workflows).
