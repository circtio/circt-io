# frozen_string_literal: true

require 'circt/dsl'

class LogicGates < CIRCT::Component
  input :a
  input :b
  output :and_out
  output :or_out
  output :xor_out
  output :not_out
  output :nand_out
  output :nor_out

  behavior do
    and_out <= a & b
    or_out <= a | b
    xor_out <= a ^ b
    not_out <= ~a
    nand_out <= ~(a & b)
    nor_out <= ~(a | b)
  end
end

# Write the specification as data, independent of the gate equations.
pins = %i[and_out or_out xor_out not_out nand_out nor_out]
# A  B    AND OR XOR NOT(A) NAND NOR
rows = [
  [0, 0,    0, 0, 0, 1, 1, 1],
  [0, 1,    0, 1, 1, 1, 1, 0],
  [1, 0,    0, 1, 1, 0, 1, 0],
  [1, 1,    1, 1, 0, 0, 0, 0]
]

chip = LogicGates.new('logic')
rows.each do |a, b, *expected|
  chip.set_input(:a, a)
  chip.set_input(:b, b)
  chip.propagate
  pins.zip(expected).each do |pin, want|
    actual = chip.get_output(pin)
    raise "#{pin}(#{a}, #{b}) was #{actual}, wanted #{want}" unless actual == want
  end
  equal = chip.get_output(:xor_out).zero?
  raise 'wrong equality bit' unless equal == (a == b)
  puts "a=#{a} b=#{b} equal=#{equal}"
end
puts '24 gate outputs and four equality checks passed.'
