---
title: "Getting started"
tags:
  - installation
  - quickstart
---

Use Ruby 3.1 or later to describe a circuit and check its output. The reference interpreter can run the test without a hardware compiler. Use a [workspace checkout](#get-the-workspace) for local SDK development or the full system runners.

## Install the interpreter

Install the [Ruby DSL](https://rubygems.org/gems/circt-dsl) from RubyGems. If you already installed the [full Ruby SDK](./ruby-sdk), it includes the interpreter.

```sh
gem install circt-dsl --pre
```

## Test a one-bit inverter

Select NOT in the simulator and toggle input A. The output is high only when A is low.

<div data-lab="gates"></div>

Save this file as `inverter.rb` in a new directory. The hardware has a single one-bit input and a single one-bit output.

```ruby
require 'circt/dsl'

class Inverter < CIRCT::Component
  input :a
  output :y

  behavior { y <= ~a }
end

gate = Inverter.new('demo')
[0, 1].each do |value|
  gate.set_input(:a, value)
  gate.propagate
  actual = gate.get_output(:y)
  puts "#{value} -> #{actual}"
  raise 'inverter failed' unless actual == 1 - value
end
```

```sh
ruby inverter.rb
```

```text
0 -> 1
1 -> 0
```

Inside `behavior`, `<=` connects a destination to an expression. The test drives a pin with `set_input`, settles the circuit with `propagate` and reads the result with `get_output`. Replacing `~a` with `a` makes the first assertion fail because the output is 0 for a low input.

Open `irb -rcirct/dsl` to test other inputs interactively.

## Get the workspace

Start with Git configured to preserve symbolic links. On Windows, work inside a Linux filesystem under WSL so the workspace links behave as they do in CI.

```sh
git clone https://github.com/circtio/circt-workspace.git
cd circt-workspace
git submodule update --init --recursive -- packages
ruby packages/circt-workspace/verify.rb
```

The last command checks that the 14 component projects and their links match the workspace revision. Board references, operating system trees and ROMs are separate inputs used by specific [system guides](../showcase/).

To test the source revision, save the same `inverter.rb` at the workspace root and run it with the local packages.

```sh
RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib inverter.rb
```

`-Ilib` adds the checkout's entry points to Ruby's load path. The environment variable selects the small interpreter. `--disable-gems` makes this test independent of installed gems.

After switching revisions, repeat the submodule command and package check. See [Development environment](./dev-environment) for Verilog export and cross-backend tests.

## Verification workflows

- [Test a full adder](../basics/testing-with-rspec) against all eight combinations of inputs and carry.
- [Test register timing](./first-circuit) across reset, write and hold cycles.
- Compare the [logic gates that enable a PC update](https://circt.io/blog/gates/) against a shared set of inputs.
