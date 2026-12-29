---
title: "Circuit verification with coding agents"
tags:
  - tools
  - ruby
  - testing
---

A coding agent can edit a Ruby component and run its tests in the same project. Use an independent test as the acceptance criterion. For a one-bit half adder, four input pairs cover the entire circuit.

The [browser example](https://circt.io/#agent) reproduces the failing case. To edit the circuit yourself, open the [Ruby half-adder in the simulator](https://circt.io/simulator/?example=half-adder). Select **Run tests**, change the sum expression and rerun the suite. The editor evaluates each revision in a fresh mruby worker. Select the failing row to inspect the measured output bits on the waveform.

For a local run, use your own coding agent with access to the files and a shell.

## Reproduce the failing input

After [installing the Ruby interpreter](../installation/getting-started#install-the-interpreter), download the [component](https://circt.io/labs/agent/half_adder.rb) and [test](https://circt.io/labs/agent/check.rb) into a new directory. Keep a reference copy of both files for review. The test runs with the Ruby interpreter alone.

```sh
mkdir adder-lab
curl -fL https://circt.io/labs/agent/half_adder.rb -o adder-lab/half_adder.rb
curl -fL https://circt.io/labs/agent/check.rb -o adder-lab/check.rb
cp -R adder-lab adder-original
ruby adder-lab/check.rb
```

The test exits with a failure for `a = 1` and `b = 1`. Read the output as two bits, with `carry` first and `sum` second. The expected value is binary `10`. The circuit produces `11`, which isolates the error to the sum output.

## Define the agent task

Specify the file the agent may edit, the interface it must preserve and the command that determines success. Run the agent from the directory containing `adder-lab` and `adder-original`.

```text
Debug HalfAdder in adder-lab/half_adder.rb. Reproduce the failure with
ruby adder-lab/check.rb

Explain the failing input pair. Edit only adder-lab/half_adder.rb.
Preserve the class, pin names and widths. Leave check.rb and both
files under adder-original unchanged.
Rerun the command and report the patch, exit status and results for
all four input pairs.
```

## Review the patch

The sum requires XOR. OR and XOR agree on three input pairs and differ when both inputs are high. The carry uses AND in either version.

| Inputs `a b` | Original `carry sum` | Expected `carry sum` |
| --- | --- | --- |
| `00` | `00` | `00` |
| `01` | `01` | `01` |
| `10` | `01` | `01` |
| `11` | `11` | `10` |

Set both inputs high in the simulator and compare OR with XOR. Select AND to check the carry.

<div data-lab="gates"></div>

Compare the edited file with its reference copy. A plain `git diff` omits untracked files.

```sh
diff -u adder-original/half_adder.rb adder-lab/half_adder.rb
```

The only required change is `sum <= a | b` to `sum <= a ^ b`. The diff exits with status 1 when the files differ. Verify that the test is unchanged, then rerun it independently. All four input pairs should pass with exit status zero.

```sh
cmp adder-original/check.rb adder-lab/check.rb &&
  ruby adder-lab/check.rb
```

## Verify a stateful design

A register or processor can produce different outputs for identical inputs because its state depends on earlier cycles. Include the reset sequence, initial memory contents and first divergent cycle in the task.

- Check [widths and signed values](../basics/signals-and-types) where an intermediate result can overflow.
- Compare [signal traces](./debugging) before and after each active edge, including cycles when the register should hold its value.
- Replay the [same vectors on a compiled model](./verification). Inspect [exported Verilog](../synthesis/verilog-export) for unexpected port or storage changes.

The [full adder implementation](https://circt.io/blog/full-adder/) adds a carry input and expands the test to eight vectors. The [CPU8 trace](https://circt.io/blog/cpu8/) shows how to isolate a memory write by cycle, address and data.
