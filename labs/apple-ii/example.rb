require 'circt/examples/apple2'
require 'circt/test'

# A combinational address generator for visible text cells on page 1.
class TextAddress < CIRCT::Component
  include CIRCT::DSL::Behavior

  input :row, width: 5
  input :column, width: 6
  output :address, width: 16

  behavior do
    block = cat(row[2..0], lit(0, width: 7))
    offset = case_select(row[4..3], { 1 => 40, 2 => 80 }, default: 0)
    address <= lit(0x0400, width: 16) + block + offset + column
  end
end

# Generate the expected coordinates by scanning RAM in address order.
a2 = CIRCT::Examples::Apple2
vectors = []
holes = []
(0x0400...0x0800).each do |address|
  strip, index = (address - 0x0400).divmod(128)
  group, column = index.divmod(a2::TEXT_COLS)
  row = strip + 8 * group
  if row < a2::TEXT_ROWS
    vectors << { inputs: { row: row, column: column },
                 outputs: { address: address } }
  else
    holes << address
  end
end

CIRCT::Test.check(TextAddress.new('page1'), vectors)
raise 'wrong page size' unless vectors.size == 960 && holes.size == 64
raise 'wrong holes' unless holes.first == 0x0478 && holes.last == 0x07ff
puts '960 visible bytes, 64 holes.'
