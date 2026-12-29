---
title: "Test vectors and RSpec"
tags:
  - basics
  - testing
  - ruby
---

Define the pin contract first. For a one-bit full adder, three input bits give eight possible vectors. Enumerating them is cheaper and more thorough than sampling random inputs.

## Generate all eight input vectors

Save this as `adder_vectors.rb`. The expected answer comes from ordinary Ruby arithmetic. This keeps the test independent of how the gates are arranged.

```ruby
# adder_vectors.rb
require 'circt/components'
require 'circt/test'

VECTORS = [0, 1].repeated_permutation(3).map do |a, b, cin|
  total = a + b + cin
  { inputs: { a: a, b: b, cin: cin },
    outputs: { sum: total & 1, cout: total >> 1 } }
end

if $PROGRAM_NAME == __FILE__
  adder = CIRCT::HDL::FullAdder.new('add')
  results = CIRCT::Test.check(adder, VECTORS)
  raise 'missed a case' unless results.size == 8
  p results.last
end
```

Run `RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib adder_vectors.rb` in the [workspace](../installation/getting-started). The last case adds three ones and returns `{sum: 1, cout: 1}`. A mismatch reports the zero-based vector index, input pins, output name, expected value and actual value. Keep these vectors fixed when [assigning a fix to a coding agent](../tools/coding-agents).

## Run the vectors with RSpec

After [installing the bundle](../installation/dev-environment), save this beside the fixture as `adder_spec.rb`. Run `bundle exec rspec adder_spec.rb --format documentation`. Running the file directly with `bundle exec ruby adder_spec.rb` also works.

<!-- test:compiled -->
```ruby
require 'rspec/autorun'
require_relative 'adder_vectors'

RSpec.describe CIRCT::HDL::FullAdder do
  it 'matches all three-input sums' do
    dut = described_class.new('dut')
    results = CIRCT::Test.check(dut, VECTORS)
    expect(results.size).to eq(8)
    expect(results.last).to eq(sum: 1, cout: 1)
  end
end
```

## Vector fields and clock semantics

`CIRCT::Test.check` accepts an instantiated component or a compiled session. Each vector has three fields.

| Key | Meaning |
| --- | --- |
| `inputs` | Pin names and integer values to drive. Unlisted pins retain their previous values. |
| `outputs` | Only these pins are checked. Include every output whose behavior matters to this test. |
| `commit` | On a session, use `true` for an edge that should update state. Otherwise the session only evaluates. A Ruby component propagates each row directly. |

For a counter or memory, drive both clock levels. Include reset, idle, hold and simultaneous controls. Check the value before and after each active edge. See [RTL simulation](../simulation/rtl-simulation) for a reusable session and [Verification](../tools/verification) for cross-engine and workspace tests.

Set `a = b = 1` and toggle `cin`. The sum follows `cin` and `cout` stays high. Check both outputs in **Trace**.

<div data-lab="adder"></div>
