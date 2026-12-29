---
title: "Diagrams and visualizer"
tags:
  - tools
  - diagrams
---

A component diagram shows the ports of a module. A hierarchy identifies the instance that owns a signal. A netlist shows connections between instances. A gate diagram expands the logic into primitive operations.

## Generate SVG and DOT diagrams

Use [the CLI](./cli) from a configured workspace. The command prints each output path. For Graphviz-backed formats install the `dot` executable.

```sh
bundle exec circt diagram CIRCT::HDL::FullAdder --level component --format svg --out build/views
bundle exec circt diagram CIRCT::HDL::FullAdder --level gate --bit-blasted --format dot --out build/views
```

Available single-component levels are `component`, `hierarchy`, `netlist` and `gate`. Use `--depth 2` or `--depth all` for nested components. `--bit-blasted` separates individual gate-level wires. Choose SVG for a scalable illustration, DOT for further graph processing or PNG for a raster image. The batch spelling differs slightly. `--all --mode hierarchical` requests the hierarchy for each component.

## Generate a schematic bundle in Ruby

Save this as `draw.rb` and run `bundle exec ruby draw.rb`. The object methods generate local views. The schematic bundle supplies hierarchy and signal metadata to an interactive viewer.

<!-- test:compiled -->
```ruby
require 'circt/components'
require 'circt/diagram'

adder = CIRCT::HDL::FullAdder.new('adder')
File.write('adder.svg', adder.to_svg)
File.write('adder.dot', adder.to_dot)
puts adder.to_diagram

design = CIRCT.compile(CIRCT::HDL::FullAdder, frontend: :ruby, top: 'Add')
schematic = CIRCT::Codegen::Schematic.bundle(design: design)
p schematic.fetch(:top_path)
raise 'empty hierarchy' if schematic.fetch(:components).empty?
```

`CIRCT::Diagram.component`, `hierarchy` and `netlist` build graph views from instances. `CIRCT::Diagram.gate_level` takes a [lowered gate netlist](../synthesis/gate-synthesis). A class's `to_schematic` produces structured data. Use the instance methods for quick inspection and file output.

## Compare carry generation and propagation

Select `cout` under **Probe** in the full adder. Set `a = b = 1` and toggle `cin`. The operands generate a carry, so `cout` stays high in **Waveforms**. Clear `b` and toggle `cin` again. Now `cout` follows `cin`. Compare the measured values in **Trace**.

<div data-lab="adder"></div>

The waveform viewer groups consecutive equal bus values. Use **Mark** to compare two samples and **Ruby** to inspect the implementation. A missing sample indicates an unknown value.

## Simulator schematic

The [full simulator](../simulation/browser-simulation) uses a schematic model with layout, viewport navigation, hit testing and live values. Canvas 2D and WebGL 2 share the drawing primitives. A drawing worker can update activity without rebuilding the hardware model. Match the schematic's `live_name` to the [source map](../architecture/artifacts) before looking up a nested signal.

Use a [circuit embed](./embedding) to include waveforms, traces and tests in a design review.
