---
title: "RISC-V cores and operating systems"
tags:
  - showcase
  - riscv
  - ruby
---

The RV32 core uses the branch instruction’s `funct3` field to select a signed or unsigned comparison. A test program exposes the branch decision through a memory-mapped UART. The system model also supports address translation and guest operating systems.

## Signed and unsigned branches

Two immediate loads put −1 and 1 in registers. The 32-bit pattern `$FFFFFFFF` represents either −1 or 4,294,967,295. Toggling bit 13 changes `BLT` to `BLTU`. The signed comparison branches and leaves `Y` in the output register. The unsigned comparison falls through to an instruction that overwrites `Y` with `N`.

<div data-lab="riscv"></div>

Run the comparator directly with `RHDL_MINIMAL_RUNTIME=1 ruby --disable-gems -Ilib branch.rb` from the [workspace](../installation/getting-started). Inputs remain unchanged between the two cases except for the function selector.

```ruby
require 'circt/examples/riscv'

rv = CIRCT::Examples::RISCV
branch = rv::BranchCond.new('compare')
branch.set_input(:rs1_data, 0xffff_ffff)
branch.set_input(:rs2_data, 1)
{ rv::Funct3::BLT => 1, rv::Funct3::BLTU => 0 }.each do |op, expected|
  branch.set_input(:funct3, op)
  branch.propagate
  raise 'wrong branch' unless branch.get_output(:branch_taken) == expected
end
```

The [single-cycle core](https://github.com/circtio/circt-rb-examples/blob/main/gems/circt-riscv/lib/circt/examples/riscv/hdl/cpu.rb) connects the register file, immediate generator, decoder, ALU and branch condition. The broader design includes compressed instruction decoding, control and status registers, privilege logic, an Sv32 translation cache, atomic reservation and floating-point and vector register hardware. Check the [extension and differential tests](https://github.com/circtio/circt-workspace/blob/main/spec/examples/riscv/differential_spec.rb) for behavior covered by each path.

## A pipeline has different hazards

The [five-stage core](https://github.com/circtio/circt-rb-examples/blob/main/gems/circt-riscv/lib/circt/examples/riscv/hdl/pipeline/cpu.rb) separates fetch, decode, execute, memory and writeback. If two older instructions provide the same source register, the nearer result wins. A load can still be too early to forward. The [hazard unit](https://github.com/circtio/circt-rb-examples/blob/main/gems/circt-riscv/lib/circt/examples/riscv/hdl/pipeline/hazard_unit.rb) stalls the consumer and inserts a bubble. A taken redirect overrides that stall.

<div data-lab="pipeline"></div>

Compare **Load-use**, **Redirect** and **Ignore x0** in the hazard unit trace. The Ruby test keeps the producer and consumer register numbers equal to isolate the conditions that assert `stall`.

```ruby
require 'circt/examples/riscv'

unit = CIRCT::Examples::RISCV::Pipeline::HazardUnit.new('hazard')
{ id_rs1_addr: 5, id_rs2_addr: 8, ex_rd_addr: 5, ex_mem_read: 1,
  mem_rd_addr: 0, mem_mem_read: 0, jump: 0 }.each { |k, v| unit.set_input(k, v) }
[0, 1].each do |redirect|
  unit.set_input(:branch_taken, redirect)
  unit.propagate
  actual = [:stall, :flush_if_id, :flush_id_ex].map { |pin| unit.get_output(pin) }
  raise 'redirect priority' unless actual == [1 - redirect, redirect, 1]
end
```

## Follow a virtual store to the UART

The default program writes to the UART at physical address `$10000000` in machine mode. With Sv32 enabled, the supervisor program stores to virtual address `$1000`. A writable mapping translates that address to the UART and asserts `data_we`. A read-only mapping suppresses the write and raises a store page fault (`trap_cause = 15`). Use **Probe** to inspect `data_ptw_addr1` and `data_eff_perm_w` in **Trace**. Open **Tests** to verify all three cases.

<div data-lab="riscv" data-preset="store"></div>

## Boot a guest

[Open xv6](https://circt.io/simulator/?runner=riscv) or [open Linux](https://circt.io/simulator/?runner=riscv_linux) for a fresh browser board. Guest assets depend on the selected build. Locally, use the [native development setup](../installation/dev-environment) and an RV32-capable cross toolchain. The default command-line IR runner uses the compiled engine. Prepare the guest you want to test.

```sh
git submodule update --init --recursive -- examples/riscv/software/xv6
./examples/riscv/software/build_xv6.sh
bundle exec circt examples riscv --xv6
```

The Linux build additionally stages a kernel, device tree and root filesystem. Check the [Linux build script](https://github.com/circtio/circt-workspace/blob/main/examples/riscv/software/build_linux.sh) for host and container requirements before starting the larger build.

```sh
git submodule update --init --recursive -- examples/riscv/software/linux
./examples/riscv/software/build_linux.sh
bundle exec circt examples riscv --linux
```

The platform includes a UART, timer and interrupt controllers, and a VirtIO block device. If boot stalls, compare the first divergent PC, trap cause, UART bytes and disk transactions with the [boot milestone tests](https://github.com/circtio/circt-workspace/blob/main/spec/examples/riscv/linux_boot_milestones_spec.rb). Continue through the [RISC-V implementation series](https://circt.io/blog/series/risc-v/).
