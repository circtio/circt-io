---
title: "Diagrams and visualizer"
tags:
  - tools
  - diagrams
---

Pick a view based on what you are tracing. A port diagram answers which pins cross the boundary. A hierarchy answers which instance owns them. A netlist answers what connects them. A gate diagram follows the logic one bit at a time.

## Generate a diagram

Use [the CLI](./cli) from a configured workspace. The command prints each output path. For Graphviz-backed formats install the `dot` executable.

```sh
bundle exec circt diagram CIRCT::HDL::FullAdder --level component --format svg --out build/views
bundle exec circt diagram CIRCT::HDL::FullAdder --level gate --bit-blasted --format dot --out build/views
```

Available single-component levels are `component`, `hierarchy`, `netlist` and `gate`. Use `--depth 2` or `--depth all` for nested components. `--bit-blasted` separates individual gate-level wires. Choose SVG for a scalable illustration, DOT for further graph processing or PNG for a raster image. The batch spelling differs slightly. `--all --mode hierarchical` requests the hierarchy for each component.

## Use the Ruby API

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

## Trace a path in the visualizer

Select the carry output in the adder. A carry can pass through from `cin` or arise from the two operands. Set `a` and `b` high and change `cin`. Then clear one input. Compare **Path** with **Timing** to see which term drives `cout` in each case.

<div data-lab="adder"></div>

The visualizer draws circuits, block connections and sampled waveforms. A probe highlights the selected signal and connected logic. A marked sample lets you compare a previous state with another point. A bus groups consecutive equal values. A missing sample remains unknown. It should never be interpreted as a numeric zero.

The [full simulator](../simulation/browser-simulation) uses a schematic model with layout, viewport navigation, hit testing and live values. Canvas 2D and WebGL 2 share the drawing primitives. A drawing worker can update activity without rebuilding the hardware model. Match the schematic's `live_name` to the [source map](../architecture/artifacts) before looking up a nested signal.

For an article or technical review, [share an interactive view](./embedding) with the probe and history controls available.
