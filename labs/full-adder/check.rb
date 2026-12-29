one = CIRCT::HDL::FullAdder.new
[0, 1].repeated_permutation(3) do |a, b, carry|
  drive(one, a: a, b: b, cin: carry)
  total = 2 * one.get_output(:cout) + one.get_output(:sum)
  check("full adder #{a} + #{b} + #{carry}", total, a + b + carry)
end

wide = CIRCT::HDL::RippleCarryAdder.new('address_sum', width: 16)
# Each row is A, B, low word, unsigned carry, signed overflow.
[
  [0xfffe, 2, 0x0000, 1, 0],
  [0xfffd, 2, 0xffff, 0, 0],
  [0xffff, 1, 0x0000, 1, 0],
  [0x7ffe, 2, 0x8000, 0, 1]
].each do |a, b, sum, carry, overflow|
  drive(wide, a: a, b: b, cin: 0)
  observed = %i[sum cout overflow].map { |pin| wide.get_output(pin) }
  check(format('address sum $%04X + %d', a, b), observed, [sum, carry, overflow])
end

# Read PC and length from the running CPU, then compare the two components.
[0xfffe, 0xfffd].each do |entry|
  board = boot(entry: entry)
  3.times { board.clock_cycle }
  check('increment selected', wire(board, :ctrl_pc_inc_en), 1)
  drive(wide, a: board.pc, b: wire(board, :dec_instr_length), cin: 0)
  check('next address', wire(board, :pc_next), wide.get_output(:sum))
  puts format('$%04X -> $%04X, carry %d', board.pc, wire(board, :pc_next), wide.get_output(:cout))
end
puts 'PASS eight full-adder rows, four boundary vectors and both PC sums'
