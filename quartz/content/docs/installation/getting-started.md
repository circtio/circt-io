---
title: "Getting started"
tags:
  - installation
  - quickstart
---

You can test a circuit with Ruby 3.1 or newer and a Git checkout. The first example uses the dependency-free Ruby interpreter. The compiler and native simulation engines can wait until you want to export a design or compare backends.

## Get the workspace

Start with Git configured to preserve symbolic links. On Windows, work inside a Linux filesystem under WSL so the workspace links behave as they do in CI.

```sh
git clone https://github.com/circtio/circt-workspace.git
cd circt-workspace
git submodule update --init --recursive -- packages
ruby packages/circt-workspace/verify.rb
```

The last command checks that the 14 component projects and their links match the workspace revision. Board references, operating system trees and ROMs are separate inputs used by specific [system guides](../showcase/).

Use the local packages here. The `rhdl` gem on RubyGems belongs to another project and the published `circt` gem is a verifier preview. If a collaborator has a different setup, compare `git rev-parse HEAD` in the workspace and repeat the submodule command after selecting the same revision.

## Invert one bit

Select NOT and toggle input A. Its output is high only when A is low.

<div data-lab="gates"></div>

Save this file as `inverter.rb` at the workspace root. The hardware has a single one-bit input and a single one-bit output.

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

Run it from that directory.

```sh
RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib inverter.rb
```

```text
0 -> 1
1 -> 0
```

`-Ilib` adds the checkout's entry points to Ruby's load path. The environment variable selects the small interpreter. `--disable-gems` makes this test independent of installed gems.

Inside `behavior`, `<=` connects a destination to an expression. The test changes a pin with `set_input`, allows the circuit to settle with `propagate` and reads a value with `get_output`. Try replacing `~a` with `a`. The first assertion should now catch the wiring error.

## Keep experimenting

For a REPL, start `RHDL_MINIMAL_RUNTIME=1 irb -Ilib -rcirct/dsl` and paste the Ruby block. If the require fails, check that you're in the workspace root and that the package verification above passed.

Next, [build a register](./first-circuit) to see why the same inputs can lead to different outputs at different times. The [gates walkthrough](https://circt.io/blog/gates/) puts several logic functions side by side.
