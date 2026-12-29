# frozen_string_literal: true

require 'circt/dsl'

class Counter4 < CIRCT::SequentialComponent
  include CIRCT::DSL::Sequential

  input :clk
  input :rst
  output :count, width: 4

  sequential clock: :clk, reset: :rst,
             reset_values: { count: 0 } do
    count <= count + 1
  end
end

counter = Counter4.new('timer')
drive = lambda do |clock, reset, expected|
  counter.set_input(:clk, clock)
  counter.set_input(:rst, reset)
  counter.propagate
  value = counter.get_output(:count)
  raise "clock=#{clock} reset=#{reset} count=#{value}, expected #{expected}" unless value == expected
  value
end

drive.call(0, 1, 0)
drive.call(0, 0, 0)
18.times do |i|
  expected = (i + 1) % 16
  actual = drive.call(1, 0, expected)
  puts "Edge #{i + 1} → #{format('%04b', actual)}" if i >= 13
  drive.call(1, 0, expected) # high again, no new edge
  drive.call(0, 0, expected) # falling edge
end

# Count is 2 and the clock is low. A synchronous reset would wait.
drive.call(0, 1, 0) # asynchronous assertion
drive.call(1, 1, 0) # reset wins on a rising edge
drive.call(1, 0, 0) # release while high, no new edge
drive.call(0, 0, 0)
drive.call(1, 0, 1)
puts 'Rollover, held levels, falling edges and reset checks passed.'
