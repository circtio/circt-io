# frozen_string_literal: true

require 'circt/dsl'
require 'circt/test'

class FullAdder < CIRCT::Component
  input :a
  input :b
  input :cin
  output :sum
  output :cout
  output :propagate_bit
  output :generate_bit
  output :carry_in_bit

  behavior do
    propagate_bit <= a ^ b
    generate_bit <= a & b
    carry_in_bit <= cin & propagate_bit
    sum <= propagate_bit ^ cin
    cout <= generate_bit | carry_in_bit
  end
end

# Check the two result bits against ordinary integer addition.
vectors = [0, 1].repeated_permutation(3).map do |a, b, cin|
  total = a + b + cin
  { inputs: { a: a, b: b, cin: cin },
    outputs: { sum: total % 2, cout: total / 2 } }
end
CIRCT::Test.check(FullAdder.new('bit'), vectors)

# Build four stages once. The next stage reads the previous carry.
class Ripple4 < CIRCT::Component
  input :a, width: 4
  input :b, width: 4
  input :cin
  output :sum, width: 4
  output :cout

  4.times do |i|
    stage = :"bit#{i}"
    instance stage, FullAdder
    wire :"left#{i}"
    wire :"right#{i}"
    wire :"sum#{i}"
    port :"left#{i}" => [stage, :a]
    port :"right#{i}" => [stage, :b]
    port [stage, :sum] => :"sum#{i}"
    if i.zero?
      port :cin => [stage, :cin]
    else
      port [:"bit#{i - 1}", :cout] => [stage, :cin]
    end
  end
  port [:bit3, :cout] => :cout

  behavior do
    [left0, left1, left2, left3].each_with_index { |pin, i| pin <= a[i] }
    [right0, right1, right2, right3].each_with_index { |pin, i| pin <= b[i] }
    sum <= cat(sum3, sum2, sum1, sum0)
  end
end

word = Ripple4.new('word')
16.times do |a|
  16.times do |b|
    [0, 1].each do |cin|
      word.set_input(:a, a)
      word.set_input(:b, b)
      word.set_input(:cin, cin)
      word.propagate
      result = word.get_output(:sum) + 16 * word.get_output(:cout)
      raise "wrong result for #{a} + #{b} + #{cin}" unless result == a + b + cin
    end
  end
end
puts 'Eight full-adder rows and 512 four-bit additions passed.'
