source = <<~'ASM'
    JSR SUM
    STA $20
    JMP ($12FF)
  SUM:
    LDA #$00
    LDX #$04
  LOOP:
    CLC
    ADC $02FF,X
    DEX
    BNE LOOP
    RTS
ASM

bytes = MOS::Assembler.new.assemble(source, ENTRY)
board, cpu = load_board(bytes)
vector = board.read_mem(0xfffc) | (board.read_mem(0xfffd) << 8)
raise 'invalid reset state' unless [board.clock_count, vector, board.pc, cpu.get_output(:sync)] == [7, ENTRY, ENTRY, 1]

edges = capture(board, cpu, 4)
expected = [
  [0x8000, 0x20, 1, 0x8001],
  [0x8001, 0x08, 0, 0x8001],
  [0x8001, 0x08, 0, 0x8002],
  [0x8002, 0x80, 0, 0x8003]
]
edges.each do |clock, e|
  row = e.values_at(:addr, :byte, :sync, :pc)
  puts '%d  R $%04X = $%02X  SYNC=%d  PC=$%04X' % [clock, *row]
  raise "fetch mismatch at clock #{clock}" unless e[:rw] == 1 && row == expected[clock - 1]
end
raise 'assembler and fixture differ' unless bytes == CHECKSUM
puts 'PASS reset vector, four bus reads and all 20 instruction bytes'
