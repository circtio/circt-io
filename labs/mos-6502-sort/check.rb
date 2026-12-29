# The bubble sort from the MOS 6502 integration suite.
source = <<~'ASM'
  OUTER:
    LDA #$00
    STA $20
    LDX #$00
  INNER:
    LDA $10,X
    STA $21
    INX
    CMP $10,X
    BCC NO_SWAP
    BEQ NO_SWAP
    LDA $10,X
    DEX
    STA $10,X
    INX
    LDA $21
    STA $10,X
    LDA #$01
    STA $20
  NO_SWAP:
    CPX #$04
    BNE INNER
    LDA $20
    BNE OUTER
    BRK
ASM

code = MOS::Assembler.new.assemble(source, ENTRY)
board, cpu = load_board(code, bytes: ITEMS, base: 0x10)
edges = capture(board, cpu, SORT_LIMIT)
raise 'sort timed out' unless board.halted?
result = 5.times.map { |i| board.read_mem(0x10 + i) }
puts "RAM after sort #{result.inspect}"
raise 'wrong order or lost item' unless result == ITEMS.sort

# Group the actual indexed CMP reads by outer-loop fetch. The final item
# starts in the right place, so an off-by-one error can pass the check above.
passes = []
edges.each_value do |e|
  passes << [] if e[:sync] == 1 && e[:addr] == ENTRY
  if e[:pc] == 0x800d && e[:rw] == 1 && e[:addr].between?(0x10, 0x14)
    passes.last << e[:addr]
  end
end
raise "incomplete comparison pass #{passes.inspect}" unless passes == [[0x11, 0x12, 0x13, 0x14]] * 4
raise 'wrong sort image' unless code == SORT
raise 'swap flag still set' unless board.read_mem(0x20).zero?
writes = edges.values.count { |e| e[:rw] == 0 }
fetches = edges.values.count { |e| e[:sync] == 1 }
raise 'unexpected sort trace' unless [edges.length, fetches, writes] == [726, 169, 35]

# Use the original routine with a five-byte count on both permutations.
checksum = CHECKSUM.dup
checksum[11] = ITEMS.length
[ITEMS, result].each do |bytes|
  board, cpu = load_board(checksum, bytes: bytes)
  capture(board, cpu, CHECKSUM_CLOCKS + 17)
  raise 'permutation changed the sum' unless board.read_mem(0x20) == 25 && board.pc == 0x7856
end
puts 'PASS 4 passes, 16 comparisons, 35 writes, 726 clocks. Both checksums are $19.'
