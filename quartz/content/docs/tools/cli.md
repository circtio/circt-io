---
title: "Command-line reference"
tags:
  - tools
  - cli
---

Run `bundle exec circt --help` from the [workspace root](../installation/dev-environment) to list commands. Use `bundle exec circt <command> --help` for flags. A **component reference** can be a library class such as `CIRCT::HDL::Counter` or a path returned by `tui --list`.

## Component inspection and code generation

Each command below follows `bundle exec circt`.

| Command | Options and output |
| --- | --- |
| `tui --list` | List available component paths. |
| `tui sequential/counter --signals outputs` | Open the terminal debugger. Choose `all`, `inputs`, `outputs` or comma-separated signal names. |
| `diagram CIRCT::HDL::ALU --level component --format svg --out build/diagrams` | Render a component, hierarchy, netlist or gate diagram. [Diagram options](./diagrams) |
| `export --lang verilog --top Acc --out build/hdl CIRCT::HDL::Counter` | Export a named Verilog module. Use `--all --scope lib` for a batch. [Export guide](../synthesis/verilog-export) |
| `import --mode verilog --input build/hdl/Acc.v --top Acc --out build/import --no-raise` | Verify the exported file and retain a report. Omit `--no-raise` to generate Ruby. [Import modes](../synthesis/legacy-ip-integration) |
| `gates --stats` | Report gate-level statistics. `--export` emits netlist JSON and `--simcpu` selects example datapath components. |
| `generate` | Generate diagrams and HDL exports together. |
| `clean`, `regenerate` | Remove generated outputs, or remove and rebuild them. Preserve any hand edits outside generated directories first. |
| `hygiene` | Check repository submodules, ignore rules, tracked temporary files and shared symlinks. |

For native plugins, `bundle exec circt-native build rust interpreter` builds the RTL interpreter and `bundle exec circt-native build gates interpreter` builds the gate interpreter. Replace `interpreter` with `jit`, `compiler` or `all` to choose more engines. Build before opening a Ruby process that loads the plugin.

## System runners

Use `bundle exec circt examples <name> --help` for runner-specific options. Check the selected execution mode before comparing traces. For example, the default 6502 demo runs an instruction-level emulator. Add `--mode ruby` to run the Ruby hardware model.

| Example command | Starting point |
| --- | --- |
| `examples mos6502 --demo` | [6502 instruction-level emulator and core](../showcase/building-a-6502) |
| `examples apple2 --demo` | [Apple II system](../showcase/apple-ii-system) |
| `examples gameboy --demo` | [Game Boy system](../showcase/game-boy-implementation). A local cartridge can be a positional argument. |
| `examples riscv --xv6` | [RISC-V](../showcase/risc-v-rv32i). Prepare guest software first. |
| `examples ao486 import --out build/ao486` | [AO486 import](../showcase/ao486) |
| `examples sparc64 import` | [SPARC64 import](../showcase/sparc64) |

The [CPU8 example](../showcase/8bit-cpu) has a Ruby harness. Save its program and run it directly. There is no `examples cpu8` subcommand.

## Work with Apple II disk images

Use `bundle exec circt disk info path/to/disk.dsk` to inspect an image before conversion. Use a copy of any input you want to preserve.

| Operation | Options |
| --- | --- |
| `convert` | Convert an image to binary. Supply `--output` and use `--prodos` when appropriate. |
| `boot` | Extract the boot sector. |
| `tracks` | Extract a range with `--start-track` and `--end-track`. |
| `memdump` | Boot with `--rom` and dump memory. Limit runtime with `--max-cycles` and choose a hexadecimal range with `--base-addr` and `--end-addr`. |

For build checks, packaging and scoped test suites see [Verification](./verification). The [browser terminal](../simulation/browser-simulation) controls a running machine and has its own command set.
