---
title: "RISC-V cores and operating systems"
tags:
  - showcase
  - riscv
  - ruby
---

A single instruction bit can change whether a program prints Y or N. Begin with a comparator in the RV32 core, then follow its decision through the program counter and a memory-mapped serial port. The same system also exercises virtual memory and guest operating systems.

## Signed and unsigned branches

Two immediate loads put −1 and 1 in registers. The 32-bit pattern `$FFFFFFFF` represents either −1 or 4,294,967,295. Bit 13 changes the branch's function field from BLT to BLTU. The instruction at the skipped address overwrites Y with N.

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

This lab drives the forwarding and hazard units directly. Try **Load-use**, **Redirect** and **Ignore x0**. Observe which inputs stay constant while `stall` changes. In the following Ruby test, the destination and consumer match throughout.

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

The supervisor program sets the machine return address, enters supervisor mode and enables Sv32. Its store uses a virtual address. Inspect the page-table reads, write permission, physical address and any trap before checking the serial byte. The UART is at physical address `$10000000`.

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
