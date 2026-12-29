---
title: "Ports and interfaces"
tags:
  - basics
  - ruby
  - interfaces
---

Define which component owns each signal before writing its behavior. A data bus goes from the producer to the consumer. A ready signal can travel the other way across the same interface. Flattened port names let a testbench drive these connections one pin at a time.

## Wire two library components

A NAND gate inverts the result of an AND. Here the intermediate signal connects one child directly to another. The parent needs three external pins.

```ruby
require 'circt/components'
require 'circt/test'

class NandPair < CIRCT::Component
  input :left
  input :right
  output :value
  instance :both, CIRCT::HDL::AndGate
  instance :invert, CIRCT::HDL::NotGate
  port :left => [:both, :a0]
  port :right => [:both, :a1]
  port [:both, :y] => [:invert, :a]
  port [:invert, :y] => :value
end

dut = NandPair.new('pair')
vectors = [0, 1].product([0, 1]).map do |a, b|
  { inputs: { left: a, right: b }, outputs: { value: 1 ^ (a & b) } }
end
p CIRCT::Test.check(dut, vectors)
```

Read each `port` connection left to right. A symbol identifies a parent port or wire. A pair identifies a child instance and one port. Supply parameter overrides to `instance` after the component class. When several drivers could supply an input, place a mux in front of it. Give each output one driver.

## Group a handshake

A bundle lists fields from one endpoint's perspective. Here the source drives `data` and `valid`. The sink drives `ready`. Sampling an edge with both control signals high transfers a byte.

```ruby
require 'circt/dsl'

class Stream < CIRCT::Sim::Bundle
  field :data, width: 8, direction: :output
  field :valid, width: 1, direction: :output
  field :ready, width: 1, direction: :input
end

class Sink < CIRCT::Component
  output_bundle :rx, Stream
  input :space
  output :accept

  behavior do
    rx_ready <= space
    accept <= rx_valid & space
  end
end

sink = Sink.new('sink')
sink.set_input(:rx_data, 42)
sink.set_input(:rx_valid, 1)
[0, 1].each do |space|
  sink.set_input(:space, space)
  sink.propagate
  raise 'handshake' unless sink.get_output(:accept) == space
end
```

The naming is easy to reverse. `input_bundle` preserves the declared field directions. `output_bundle` flips them by default. This sink sees `rx_valid` as an input and `rx_ready` as an output. A real producer must hold its data stable while `valid` is high and `ready` is low.

## Index repeated pins

Use `input_vec` and `output_vec` for repeated ports and `vec` for repeated internal signals. This two-lane input exposes `lane_0` and `lane_1` as separate bytes. Lane zero supplies the low byte.

```ruby
require 'circt/dsl'

class JoinBytes < CIRCT::Component
  input_vec :lane, count: 2, width: 8
  output :word, width: 16
  behavior { word <= cat(lane_1, lane_0) }
end

joiner = JoinBytes.new('pack')
joiner.set_input(:lane_0, 0x34)
joiner.set_input(:lane_1, 0x12)
joiner.propagate
raise 'byte order' unless joiner.get_output(:word) == 0x1234
```

Verify the flattened names and widths before connecting a compiled model. A [hierarchy diagram](../tools/diagrams) helps find crossed connections. The [bundle tests](https://github.com/circtio/circt-workspace/blob/main/spec/rhdl/hdl/bundle_spec.rb) cover nested fields, direction changes and access by field.
