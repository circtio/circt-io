# Force a second fetch of address zero. Its owner must have changed.
boot = BOOT.dup
boot[0, 3] = [0xc3, 0xfc, 0x00] # JP $00FC
cart = Array.new(0x8000, 0)
cart[0x100, 3] = [0xc3, 0, 0]   # JP $0000
cart[0, 3] = [0x3e, 0x5a, 0x76] # LD A,$5A and HALT
board = reset_board(boot)
68.times { board_dot(board, boot, cart) }
observed = read_pins(board, :debug_acc, :debug_pc, :debug_halt_n)
raise 'boot overlay still active' unless observed == [0x5a, 3, 0]

# A separate banked cartridge uses address ranges as mapper commands.
mapper = device(DMG::MBC1, ce: 1, rom_mask: 0x7f, ram_mask: 3)
edge(mapper, reset: 1)
[[0, 0x0a], [0x2000, 0], [0x4000, 2], [0x6000, 1]].each do |address, data|
  edge(mapper, reset: 0, cpu_wr: 1, cpu_addr: address, cpu_di: data)
end
banks = read_pins(mapper, :rom_bank_0, :rom_bank, :ram_bank, :ram_enable)
raise 'mapper command lost' unless banks == [0x40, 0x41, 2, 1]
puts 'PASS · page zero came from the cart. MBC1 selected banks $40 and $41.'
