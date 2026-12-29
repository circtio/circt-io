---
title: Getting started
date: 2025-02-01
tags:
  - installation
  - quickstart
---

You need Git with symbolic links enabled and Ruby 3.1 or newer. The Ruby interpreter can run a circuit directly from the checkout, with gems disabled.

## Get the workspace

The [CIRCT workspace](https://github.com/circtio/circt-workspace) pins compatible versions of the Ruby SDK, examples and other components. The public `rhdl` gem belongs to a different project. The public `circt` gem is a verifier preview. Use the local packages for this guide.

```sh
git clone https://github.com/circtio/circt-workspace.git
cd circt-workspace
git submodule update --init --recursive -- packages
ruby packages/circt-workspace/verify.rb
```

The last command checks the pinned projects and their links. The larger board reference repositories can stay uninitialized. Run the remaining commands from the workspace root.

## Invert one bit

Paste the entire block into a shell. It loads the Ruby hardware description language from `lib`, builds a one-bit inverter and tries both possible inputs.

```sh
RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib -rcirct/dsl <<'RUBY'
class Inverter < CIRCT::Component
  input :a
  output :y

  behavior { y <= ~a }
end

gate = Inverter.new('demo')
[0, 1].each do |value|
  gate.set_input(:a, value)
  gate.propagate
  puts "#{value} -> #{gate.get_output(:y)}"
end
RUBY
```

You should see two lines.

```text
0 -> 1
1 -> 0
```

Inside `behavior`, `y <= ~a` describes a wire carrying the inverse of `a`. After each input change, `propagate` lets the circuit settle before you read `y`.

## Keep experimenting

If you have IRB, open an interactive session and paste the Ruby code between the two `RUBY` markers.

```sh
RHDL_MINIMAL_RUNTIME=1 irb -Ilib -rcirct/dsl
```

Continue with [a register that remembers a value](./first-circuit) using the same interpreter. For Verilog export or compiled simulation, [set up the development tools](./dev-environment).
