---
title: "SPARC64 and shared memory"
tags:
  - showcase
  - import
  - sparc64
---

The imported W1 system contains two physical OpenSPARC cores. A bare-metal program gives each core four inputs. It checks that each core can compute a partial sum, read the other core's result and agree on a final answer through shared RAM.

## Check the workload before building the machine

Run this as `bundle exec ruby workload.rb` from the [configured workspace](../installation/dev-environment). This reads the actual program description and checks its expected result against ordinary Ruby arithmetic. It requires the workspace fixture files. The expensive hardware run is separate.

<!-- test:compiled -->
```ruby
require 'circt/examples/sparc64'
root = ENV.fetch('CIRCT_WORKSPACE', Dir.pwd)
require File.join(root, 'examples/sparc64/utilities/integration/programs')

board = CIRCT::Examples::SPARC64
program = board::Integration::Programs.fetch(:dual_core_sum_squares)
partial = [[2, 3, 5, 7], [11, 13, 17, 19]].map do |batch|
  batch.sum { |number| number * number }
end
raise 'wrong core count' unless program.cores == 2
raise 'unexpected result' unless partial.sum == program.expected_value
p [board::Import::SystemImporter::DEFAULT_TOP, partial, partial.sum]
```

The partial sums are 87 and 940. Both reductions should produce **1,027**. Single-worker programs use a lock and park the second worker. The [multicore workload](https://github.com/circtio/circt-workspace/blob/main/examples/sparc64/utilities/integration/programs.rb) explicitly enables both cores. Hardware strands 0 and 4 run in the fast-boot configuration. Host simulator thread count is an independent setting.

## Import W1

Prepare the reference tree and [compiler](../installation/dev-environment). The staging logic uses the mixed import path. For the guest checks, install Arcilator, a C++ compiler, `llc`, SPARCV9-capable `llvm-mc`, `ld.lld` and `llvm-objcopy`. Build native engines before comparing native execution. Use a fresh output directory because the importer cleans its destination by default.

```sh
git submodule update --init --recursive -- examples/sparc64/reference
bundle exec circt examples sparc64 import --out build/w1 --keep-workspace
bundle exec rspec spec/examples/sparc64/runners/multicore_spec.rb
INCLUDE_SLOW_TESTS=1 bundle exec rspec spec/examples/sparc64/integration/multicore_spec.rb
```

The [system importer](https://github.com/circtio/circt-rb-examples/blob/main/gems/circt-sparc64/lib/circt/examples/sparc64/utilities/import/system_importer.rb) starts from `Top/W1.v`. Override `--reference-root`, `--top-file` and `--top` together when supplying a different tree. Strict mode is enabled by default. The runner specs exercise their own staging and build paths.

## Interpret the mailbox

The fast-boot reset vector reaches DRAM at `$10000`. The guest records big-endian 64-bit words in shared memory. Check acknowledged Wishbone transfers. A write takes effect on acknowledgment.

| Guest address | Meaning |
| --- | --- |
| `$1040`, `$1048`, `$1050` | Core 0 identity, partial sum and reduction |
| `$1060`, `$1068`, `$1070` | Core 1 identity, partial sum and reduction |
| `$1008` | Final result, stored before completion |
| `$1000` | Status. Zero is pending, one is success and all ones is guest failure. |

Require the right identities, both partial sums, peer reads, both reductions and the final status. Also check timeout and unmapped accesses. This run covers two active strands, shared RAM and the Wishbone bridge. Broader claims about operating-system boot or cache coherence need their own workloads. See the [runner notes](https://github.com/circtio/circt-workspace/blob/main/examples/sparc64/README.md) for backend selection and the memory protocol.
