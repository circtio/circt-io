# frozen_string_literal: true

require_relative 'half_adder'

adder = HalfAdder.new('bit')
failures = 0
[0, 1].repeated_permutation(2) do |a, b|
  adder.set_input(:a, a)
  adder.set_input(:b, b)
  adder.propagate

  expected = a + b
  actual = (adder.get_output(:carry) << 1) | adder.get_output(:sum)
  passed = actual == expected
  failures += 1 unless passed
  puts format('%s a=%d b=%d expected=%02b actual=%02b',
              passed ? 'PASS' : 'FAIL', a, b, expected, actual)
end
exit(failures.zero? ? 0 : 1)
