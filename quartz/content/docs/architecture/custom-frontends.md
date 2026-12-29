---
title: "Register a custom frontend"
tags:
  - architecture
  - compiler
  - ruby
---

A frontend maps a source object to hardware. If a tool already supplies MLIR or compatible bytecode, pass the bytes directly to `frontend: :mlir`. A registered emitter is useful when your application has its own source types, validation or elaboration rules.

## Accept a width as input

Imagine a build service that accepts an integer and returns a circuit inverting a word of that width. Register the source type on a local compiler. A different caller's compiler remains unchanged.

<!-- test:compiled -->
```ruby
require 'circt/components'
require 'circt/core'

compiler = CIRCT::Compiler.new
compiler.register(:invert_width) do |bits, top:|
  raise ArgumentError, 'expected 1..32' unless bits.is_a?(Integer) && bits.between?(1, 32)
  raise ArgumentError, 'choose a top' if top.to_s.empty?

  CIRCT::HDL::BitwiseNot.to_mlir_hierarchy(
    top_name: top, parameters: { width: bits }
  )
end

design = compiler.compile(6, frontend: :invert_width, top: 'Invert6')
raise 'wrong pins' unless design.interface.map(&:width) == [6, 6]
puts CIRCT::Codegen.verilog(design)
```

Run this with `bundle exec ruby emitter.rb` after [compiler setup](../installation/dev-environment). The input is an integer during elaboration. The hardware input `a` remains a six-bit port. Try `0` as the width and check that the error appears before a backend is selected.

## Emitter contract

`register` accepts a name and a Ruby block. The block receives the caller's input, `top:` and any extra keyword options. Duplicate registration on the same compiler raises an error. Return one of these values.

| Return value | Compiler behavior |
| --- | --- |
| String containing hardware MLIR or bytecode | Verify and select a top |
| `CIRCT::Compiler::Emission` | Also retain source files, provenance, hints and an optional suggested top |
| `CIRCT::Design` | Reuse the verified design after checking any requested top matches |

For a generated file, preserve a reproducible path and a short description of the emitter. In this second example, `__FILE__` records the Ruby file that generated the hardware.

<!-- test:compiled -->
```ruby
require 'circt/components'
require 'circt/core'

compiler = CIRCT::Compiler.new
compiler.register(:library_part) do |part, top:|
  CIRCT::Compiler::Emission.new(
    mlir: part.to_mlir_hierarchy(top_name: top),
    top: top,
    files: [__FILE__],
    provenance: { emitter: 'library_part', version: 1 }
  )
end
design = compiler.compile(CIRCT::HDL::HalfAdder, frontend: :library_part, top: 'Half')
raise 'missing output' unless design.interface.map(&:name).include?('cout')
p design.provenance
```

A caller-supplied `top:` takes priority over the suggested name. Validate the source separately from compiler diagnostics. Then run [the same vectors](../tools/verification) with a trusted reference and at least one real session. To add an execution engine instead, use the [backend registry](./backend-plugins).
