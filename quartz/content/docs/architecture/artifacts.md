---
title: "Artifacts, source maps and caches"
tags:
  - architecture
  - compiler
  - artifacts
---

Use MLIR text for code review, bytecode to resume compilation and the compiled model directory to run a simulation on a compatible worker. The directory includes a manifest that identifies the design, backend, toolchain and build options.

| Artifact | Keep it for |
| --- | --- |
| `design.mlir` | Human inspection of the full verified unit |
| `design.bytecode` | Binary input to `frontend: :mlir` with the pinned toolchain |
| `design.debug_map.to_h` | Source locations, operation identifiers and signal mappings |
| `CIRCT::Codegen.verilog(design)` | External HDL tools and synthesis |
| Model directory | Running a particular backend, target and ABI |
| VCD trace | Reviewing a specific simulation and its stimulus |

## Build and cache a simulation model

Use the [native interpreter setup](../installation/dev-environment#add-native-simulation). Save the following as `build_model.rb` and run `bundle exec ruby build_model.rb`. It creates a cache under `build/models` and writes the path of the resulting directory to `invert.path`.

<!-- test:native -->
```ruby
require 'circt/components'
require 'circt/sim/rust'

design = CIRCT.compile(CIRCT::HDL::BitwiseNot, frontend: :ruby,
                       top: 'Invert5', parameters: { width: 5 })
model = CIRCT::Backends.default.build(design, backend: :interpreter,
                                      cache: 'build/models', debug: true)
File.write('invert.path', File.dirname(model.path))
puts model.model_id
p model.manifest.fetch('ports')
```

The manifest includes the top, port types, model ID, design fingerprint, profile, backend, target, tool versions, options, capabilities, ABI and artifact digests. `debug: true` additionally writes `sources.json`. Copy the **whole directory** to a compatible host. A file path on the build host is only a convenience for this local example.

## Load the cached model in a separate process

Run `bundle exec ruby replay.rb` from the same directory. The plugin knows how to open its model. Pass build options when building, and leave them off when opening an existing model.

<!-- test:native -->
```ruby
require 'circt/sim/rust'

model = CIRCT::Model.load(File.read('invert.path'), backend: :interpreter)
CIRCT::Session.open(model) do |sim|
  sim.poke(:a, 2).evaluate.expect(:y, 29)
  sim.poke(:a, 31).evaluate.expect(:y, 0)
end
p model.origins('y')
```

Only open trusted artifacts. The loader checks identities and digests to catch corruption and stale files. These checks do not establish who produced a native binary. A mismatch is an error. Rebuild from the pinned sources into a fresh cache directory and compare the manifests.

## Resolve a signal to its Ruby source

`design.debug_map.resolve('y')` returns source spans. The version 1 map ties operations, operands, typed results and origins to verified bytecode. One fused operation can have multiple origins. A map can survive saving the verified bytecode, while `design.fingerprint` also records the original compiler input. The older `design.source_map` describes elaborated modules and reuse.

When compiling saved content with `hints:`, include the source files used by the emitter. Changed file contents invalidate their hints. In a debugger use the signal's physical name from the flat design or schematic. The [debugging guide](../tools/debugging) walks from a trace back to Ruby.

## Cache behavior

The default model cache lives under `$XDG_CACHE_HOME/rhdl/models`, falling back to `~/.cache/rhdl/models`. Changing the top, parameters, memory image, backend options or tool identity can select a different entry. Each new session has its own runtime state.

Board runners also maintain build receipts for device wrappers. Their [build manifest](https://github.com/circtio/circt-rb/blob/main/gems/circt-core/lib/rhdl/codegen/build_manifest.rb) tracks HDL, included headers, tools and options. Arcilator receipts cover the executable and state layout together. Keep a board snapshot with the compatible model and layout. A browser snapshot has a different contract from a native model directory.
