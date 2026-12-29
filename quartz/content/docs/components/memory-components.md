---
title: "RAM, ROM and queues"
tags:
  - components
  - memory
  - ruby
---

A RAM has separate contracts for reading and writing. A synchronous write changes storage on an edge. An asynchronous read follows the current address as the inputs settle. A synchronous read adds a clock boundary to the response. Your processor must know which contract it is using.

## Synchronous writes and asynchronous reads

The library RAM stores 256 bytes. In this test, address 7 starts at `0x12` and address 8 at `0x34`. The write takes effect at the rising edge. Changing the read address afterwards needs no new edge.

```ruby
require 'circt/components'
require 'circt/test'

ram = CIRCT::HDL::RAM.new('scratch')
ram.load_program([0x12, 0x34], 7)
CIRCT::Test.check(ram, [
  { inputs: { clk: 0, addr: 7, din: 0xa5, we: 1 }, outputs: { dout: 0x12 } },
  { inputs: { clk: 1 }, commit: true, outputs: {} },
  { inputs: { clk: 0, addr: 8, we: 0 }, outputs: { dout: 0x34 } },
  { inputs: { addr: 7 }, outputs: { dout: 0xa5 } }
])
raise 'overwrote neighbor' unless ram.read_mem(8) == 0x34
```

Write a nonzero value in the lab, disable writes and visit a different address. Return to the first address. The byte belongs to the storage cell even if the data input has changed.

<div data-lab="ram"></div>

## Define a smaller memory

A depth of 16 needs four address bits. This component exposes a synchronous write and a combinational read. It gives the write and read independent addresses.

```ruby
require 'circt/dsl'

class Scratchpad < CIRCT::Component
  include CIRCT::DSL::Memory
  input :clk
  input :we
  input :dst, width: 4
  input :src, width: 4
  input :data, width: 8
  output :value, width: 8

  memory :cells, depth: 16, width: 8
  sync_write :cells, clock: :clk, enable: :we, addr: :dst, data: :data
  async_read :value, from: :cells, addr: :src
end

dut = Scratchpad.new('local')
{ we: 1, dst: 9, src: 0, data: 42 }.each { |pin, v| dut.set_input(pin, v) }
[0, 1].each do |level|
  dut.set_input(:clk, level)
  dut.propagate
end
dut.set_input(:we, 0)
dut.set_input(:src, 9)
dut.propagate
raise 'wrong byte' unless dut.get_output(:value) == 42
```

To request a registered read, replace the read declaration with `sync_read :value, from: :cells, clock: :clk, addr: :src` and drive the next edge before checking it. For a ROM, omit writes and use `initial:` on the memory declaration to supply initial words. The library `ROM` also exposes `load_contents` for a Ruby testbench.

For a small fixed decoder, use [`case_select`](./combinational-logic#select-an-operation) with a default, or drive an address into a ROM. The memory DSL's `lookup_table` helper can evaluate entries in a direct Ruby test, but the pinned compiler can emit constant outputs for that table. Verify at least two distinct entries after compilation before relying on a decoder in a larger circuit.

## Choose a storage layout

| Component | Default interface | Boundary worth testing |
| --- | --- | --- |
| `DualPortRAM` | Two address, data and write-enable groups, one clock | Simultaneous writes. Avoid writing the same location until the target's policy is defined. |
| `RegisterFile` | Eight bytes, two read addresses, one write address | Read after a write to the same register |
| `FIFO` | 16 bytes, read and write enables, empty, full, count and pointers | Last free slot, pointer wrap and an empty read |
| `Stack` | Push, pop, empty, full and stack pointer | Pop order and stack limits |

`load_program`, `read_mem` and `write_mem` are testbench conveniences on the Ruby RAM. A compiled design exposes the pins you declared. Use the same pin transitions in [cross-engine tests](../tools/verification) and inspect the target's memory inference report during [FPGA synthesis](../synthesis/fpga-workflows).
