---
title: Ruby and traditional HDLs
date: 2025-01-25
tags:
  - introduction
  - comparison
---

Consider an eight-bit multiplexer. A control bit called `select_b` chooses which of two inputs reaches the output. You can write it directly in Verilog or construct the same circuit with Ruby. The useful comparison is what survives a trip between the two.

## A Verilog module

Save this as `mux.v` in the workspace root.

```verilog
module ByteMux(
  input select_b,
  input [7:0] a, b,
  output [7:0] y
);
  assign y = select_b ? b : a;
endmodule
```

The conditional selects `b` when the control bit is one and `a` when it is zero. Both inputs are eight bits wide.

## The same choice in Ruby

```ruby
require 'circt/dsl'

class ByteMux < CIRCT::Component
  input :select_b
  input :a, width: 8
  input :b, width: 8
  output :y, width: 8

  behavior { y <= mux(select_b, b, a) }
end
```

Ruby’s `mux` describes a hardware selector. Its first argument is a signal whose value can change while the circuit runs. Ruby can also choose which circuitry to build during elaboration. [The counter example](./why-ruby-for-hardware) uses a parameter to generate several widths.

Hardware construction languages such as Chisel use a similar division of work between a host language and the hardware being described. In Verilog and VHDL, parameters, generics and generate constructs handle many of the same tasks.

## Import the Verilog and inspect the result

Follow the [compiler setup](../installation/dev-environment). Check that `circt-verilog` is on your path. Then import the file into a fresh output directory.

```sh
bundle exec circt import --mode verilog --input mux.v --top ByteMux --out generated
```

Look at the three files the command produces.

| File | What to look for |
| --- | --- |
| `generated/mux.core.mlir` | A `comb.mux` operation inside `hw.module @ByteMux`. |
| `generated/import_report.json` | The selected top, operation counts and list of raised files. |
| `generated/byte_mux.rb` | A Ruby component containing `y <= mux(select_b, b, a)`. |

The generated class uses the compatible `RHDL` namespace. Load it in a fresh Ruby process and recompile from the raised class.

```sh
bundle exec ruby -rcirct/dsl -r./generated/byte_mux -e 'puts ByteMux.to_circt_design(fresh: true).top_name'
```

The command prints `ByteMux`. Try printing `ByteMux.to_mlir` in place of the expression after `puts`. The selector and input order survive even though the temporary signal names may change.

A successful compile establishes that the raised circuit is valid. To check behavior, drive the same input values into both implementations and compare outputs. The [import guide](https://github.com/circtio/circt-docs/blob/main/docs/circt.md#import-and-regeneration) describes larger designs, mixed VHDL and SystemVerilog projects, and how to inspect unsupported operations. For the reverse direction, see [Verilog export](../installation/first-circuit#export-the-register).
