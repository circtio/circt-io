---
title: "Agent instructions"
tags:
  - tools
  - ruby
  - testing
---

Share this page with your coding agent along with the component or board name, the behavior you expect and any failing command or trace. The instructions below apply to work on an existing CIRCT design.

## Identify the design and its environment

Read the project's local instructions and find the Ruby class, its instantiation and the tests that exercise it. Record the port directions, widths, signedness and clock domains. For a processor or board, identify the program image, reset vector, memory map and peripheral inputs. Preserve those interfaces unless the requested change requires otherwise.

Use the dependency versions already selected by the project.

- **Ruby project** — Check the Gemfile and lockfile. Run project commands through `bundle exec` when the project uses Bundler. The [Ruby SDK](../installation/ruby-sdk) lists the require paths and board packages.
- **CIRCT workspace** — From the workspace root, run `ruby packages/circt-workspace/verify.rb` to check the pinned projects and `bundle check` to check the installed gems. Follow [workspace setup](../installation/getting-started#get-the-workspace) for a new checkout. A mismatch in an existing checkout can mean a component has local changes. Inspect its diff before updating anything.
- **Chapter download** — Run `ruby example.rb` with the required gems installed. To use the workspace's reference interpreter, run `RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib /path/to/example.rb` from the workspace root.

## Establish the expected behavior

Run the smallest relevant test before editing. Keep the exact command, seed, backend and first failure. For the library counter, the [component spec](https://github.com/circtio/circt-workspace/blob/main/spec/rhdl/hdl/sequential/counter_spec.rb) checks counting, rollover and synthesis.

```sh
bundle exec rspec spec/rhdl/hdl/sequential/counter_spec.rb
```

If coverage is missing, add a focused regression. Derive expected values from the interface contract or an independent calculation. Keep the original assertions intact when fixing an implementation. If the contract itself changes, document which expectations change and why.

## Trace the first incorrect signal

Use the same initial state and input sequence for every comparison. With [Ruby test vectors](../basics/testing-with-rspec#vector-fields-and-clock-semantics), unlisted inputs retain their previous values. Drive reset and enables explicitly.

| Design | Evidence to capture |
| --- | --- |
| Combinational logic | Set the inputs, call `propagate` on the Ruby component and compare every relevant output. Check the boundary values for each width. |
| Clocked component | Sample data, controls and outputs before and after the active edge. Include reset, a hold cycle and simultaneous controls. Use `commit: true` on state-changing steps in a compiled session. |
| Processor or board | Record the first differing clock, PC, instruction, bus address, write enable and data. Check the transaction against the memory or device update that follows it. |

Use [probes or a VCD trace](./debugging) to follow the first wrong value back to its driver. For a browser report, retain the checkpoint, edited inputs and sample time. Browser boards use precompiled models. Rebuild the affected model before using it to validate changed Ruby source.

## Change the Ruby design and verify it

Edit the [Ruby component](../basics/ruby-dsl-fundamentals) that owns the behavior. Ruby conditions select structure during elaboration. Use a hardware multiplexer for a decision controlled by an input signal. Check intermediate widths, reset polarity and the priority of concurrent writes.

Rerun the original command and the surrounding [regression suite](./verification). When a compiled backend is involved, replay the same vectors on both backends and compare corresponding clock phases.

## Check Verilog output

For changes that affect generated RTL, use the project's export target and [configured compiler](../installation/dev-environment#install-the-pinned-compiler). For the library counter, export into a fresh directory from the workspace root.

```sh
out=$(mktemp -d)
bundle exec circt export --lang verilog --top Counter --out "$out" CIRCT::HDL::Counter
```

Inspect `$out/Counter.v`. The default counter has eight-bit `d` and `q` ports, a rising-edge clock and an asynchronous active-high reset. For other designs, compare the [exported module](../synthesis/verilog-export) with their own port and timing contracts. Run the project's RTL tests when available.

## Report the result

State the cause, the changed files and the observed effect. Include the commands you ran, their results and the first signal or assertion that now agrees with the specification. Identify any backend, board image or tool dependency that prevented verification.
