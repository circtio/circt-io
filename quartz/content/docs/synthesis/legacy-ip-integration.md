---
title: "Import HDL and regenerate Ruby"
tags:
  - synthesis
  - import
  - ruby
---

Use an existing hardware block by importing its translation unit. A successful import gives you a verified design for simulation or export. **Raising** adds editable Ruby classes when the operations and names can be represented by the DSL. It is a separate step with separate diagnostics.

## Exercise the entire path on a small module

Save this as `import_half.rb`. After [compiler setup](../installation/dev-environment) run `bundle exec ruby import_half.rb` in a fresh working directory with the workspace bundle. This creates its own input file so you can exercise the flow without a third-party checkout.

<!-- test:compiled -->
```ruby
require 'circt/components'
require 'circt/import'
require 'circt/raise'
require 'circt/test'

original = CIRCT.compile(CIRCT::HDL::HalfAdder, frontend: :ruby, top: 'Half')
File.write('half.v', CIRCT::Codegen.verilog(original))
design = CIRCT.compile('half.v', frontend: :systemverilog, top: 'Half')
report = CIRCT::Import.from_mlir(design.bytecode, top: 'Half', strict: true)
raise report.diagnostics.inspect unless report.success?

raised = CIRCT::Raise.to_components(design.mlir, top: 'Half', strict: true)
raise raised.diagnostics.inspect unless raised.success?
part = raised.components.fetch('Half')
vectors = [0, 1].product([0, 1]).map do |a, b|
  { inputs: { a: a, b: b }, outputs: { sum: a ^ b, cout: a & b } }
end
CIRCT::Test.check(part.new('generated'), vectors)
fresh = CIRCT.compile(part, frontend: :ruby, top: 'Generated', fresh: true)
raise 'wrong top' unless fresh.top_name == 'Generated'
p report.modules.map(&:name)
```

The final `fresh: true` asks for new elaboration from the generated Ruby. Reusing the imported bytes could conceal a problem in regeneration. Keep the same vectors for the original and regenerated [native sessions](../simulation/rtl-simulation).

## Import from the command line

Start with `--no-raise` to isolate translation and verification. The second command enables generation and formatting. Use separate directories to compare reports.

```sh
bundle exec circt import --mode verilog --input half.v --top Half --out build/check --no-raise
bundle exec circt import --mode verilog --input half.v --top Half --out build/ruby --format
```

`--mode verilog` accepts Verilog and SystemVerilog. `--mode circt` takes an existing MLIR file. `--mlir-out` retains the Verilog translation. Repeated `--tool-arg` options pass settings to the translator. Strict mode is on by default. Inspect `import_report.json` or supply `--report`. A declared `--extern` can help diagnose an incomplete library. Bind every dependency before execution.

## Stage VHDL and mixed sources

Install GHDL with synthesis support in addition to `circt-verilog`. For a simple project `--mode mixed --input path/to/top.sv --top Top` scans alongside the top source. For a larger project supply `--mode mixed --manifest path/to/import.yml`. The Ruby frontends `:mixed` and `:vhdl` use the same staged path through `require 'circt/import'`.

A version 1 YAML or JSON manifest records `top.name`, `top.file` and a nonempty `files` list. File entries can include `path`, `language` and `library`. Paths resolve relative to the manifest. Specify `include_dirs`, `defines` and the `vhdl` settings for the standard, work directory, analysis arguments, synthesis arguments and synthesis targets where needed. The default VHDL standard is `08`. The [staging implementation](https://github.com/circtio/circt-rb/blob/main/gems/circt-import/lib/rhdl/codegen/circt/mixed_sources.rb) records inputs and generated Verilog under the output directory.

## Diagnose a failed import

| Symptom | What to inspect |
| --- | --- |
| No unique root | List `report.modules`, check diagnostics and select an exact top symbol. |
| Unsupported operation | Inspect `report.op_census` and `module_diagnostics`. Check whether the backend supports that operation. |
| Driver or process error | The execution profile uses settled two-state logic. Real delays, unresolved drivers and unmatched event controls need a source-level decision. Use `wired_or:` only for buses with proven wired-OR semantics. |
| `raise.name` | Two identifiers collapse to the same Ruby name. Rename the conflicting source identifiers or keep the verified design. |
| Changed startup behavior | Compare declaration values, clocked reset and memory contents separately. Exercise a reset between edges as well as at the edge. |

For editable files, `CIRCT::Raise.to_sources` returns generated source and `to_dsl` writes to an `out_dir:`. Check success and diagnostics before using either result. [AO486](../showcase/ao486) and [SPARC64](../showcase/sparc64) show how source preparation changes with a complete imported system.
