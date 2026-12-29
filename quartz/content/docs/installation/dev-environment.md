---
title: Development environment
date: 2025-02-03
tags:
  - installation
  - tooling
---

The [quick start](./getting-started) covers the Ruby interpreter. The [Ruby SDK](./ruby-sdk) includes the CLI. To develop the SDK, export Verilog or build native simulators, run the commands below in an [initialized workspace](./getting-started#get-the-workspace).

## Load the local SDK and CLI

Ruby 3.3 matches the workspace compiler checks in CI. Install Bundler, a C++17 compiler, Make and the development headers for Ruby and libffi. The native Rust engines also need stable Rust and Cargo.

```sh
bundle install
bundle exec circt --help
```

Bundler selects the SDK and example gems from the workspace. The help output lists commands such as `diagram`, `export` and `import`. Use `bundle exec` to keep the CLI and libraries on the same versions.

## Install the pinned compiler

Compiling a new design requires CIRCT release `firtool-1.143.0`. The setup task installs the tools and builds the C++ helpers used to inspect and convert designs.

```sh
bundle exec rake deps:circt
export PATH="$HOME/.local/bin:$PATH"
circt-opt --version
firtool --version
```

On Linux, if the loader cannot find a shared library, add the local library directory to your shell and repeat the version checks.

```sh
export LD_LIBRARY_PATH="$HOME/.local/lib:${LD_LIBRARY_PATH:-}"
```

Look for `firtool-1.143.0` in both reports. If a different release appears, check `command -v firtool` and `command -v circt-opt` before compiling. To verify the setup, [export the eight-bit register](./first-circuit#export-the-register).

## Add native simulation

The first command builds the native RTL interpreter. The second adds gate-level simulation.

```sh
bundle exec circt-native build rust interpreter
bundle exec circt-native build gates interpreter
```

To prepare a development workspace with all the bundled native extensions, run the build and check tasks together.

```sh
bundle exec rake native:build native:check
bundle exec ruby packages/circt-docs/examples/frontend.rb interpreter
```

The example compiles a four-bit inverter from MLIR and checks all 16 inputs. Here `interpreter` names the native Rust interpreter. The Ruby interpreter in the quick start runs the component directly.

For team development, [the workspace guide](https://github.com/circtio/circt-workspace/blob/main/README.md#rake-tasks) describes package checks and test levels. The [import guide](../synthesis/legacy-ip-integration) covers additional tools for Verilog and VHDL sources.
