require 'circt/examples/cpu8'
require 'circt/test'

class ByteAdder < CIRCT::Component
  include CIRCT::DSL::Behavior

  input :a, width: 8
  input :b, width: 8
  output :result, width: 8
  output :cout
  output :overflow

  behavior do
    total = a + b
    byte = total[7..0]
    result <= byte
    cout <= total[8]
    overflow <= ((a[7] == b[7]) & (byte[7] != a[7]))
  end
end

# The same tests exercise our adder and CPU8's full ALU.
rows = [
  # A    B   byte  carry  overflow
  [  3,   5,    8,     0,      0],
  [  1, 127,  128,     0,      1],
  [  3, 253,    0,     1,      0],
  [128, 128,    0,     1,      1]
]
vectors = rows.map do |a, b, byte, carry, overflow|
  { inputs: { a: a, b: b },
    outputs: { result: byte, cout: carry, overflow: overflow } }
end
CIRCT::Test.check(ByteAdder.new('sum'), vectors)
alu = CIRCT::HDL::ALU.new('alu', width: 8)
add = { op: CIRCT::HDL::ALU::OP_ADD, cin: 0 }
vectors.each { |v| v[:inputs].merge!(add) }
CIRCT::Test.check(alu, vectors)
puts 'Both circuits passed all four flag combinations.'

class RunningSum < CIRCT::Component
  input :clk
  input :rst
  input :en
  input :value, width: 8
  output :total, width: 8

  instance :adder, ByteAdder
  instance :acc, CIRCT::HDL::Register, width: 8
  port :clk => [:acc, :clk]
  port :rst => [:acc, :rst]
  port :en => [:acc, :en]
  port [:acc, :q] => :total
  port :total => [:adder, :a]
  port :value => [:adder, :b]
  port [:adder, :result] => [:acc, :d]
end

sum = RunningSum.new('running_sum')
steps = [
  # reset, enable, value, total after the edge
  [1, 0,   0,   0],
  [0, 1, 127, 127],
  [0, 0,   5, 127],
  [0, 1,   1, 128],
  [0, 1, 128,   0]
]
steps.each do |rst, en, value, total|
  pins = { rst: rst, en: en, value: value }
  CIRCT::Test.check(sum, [
    { inputs: pins.merge(clk: 0), outputs: {} },
    { inputs: pins.merge(clk: 1), commit: true, outputs: { total: total } }
  ])
end
puts 'Accumulator held, added and wrapped.'
