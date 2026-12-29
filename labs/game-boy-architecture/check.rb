# Observe one input clock at a time, sampling each enable before the edge.
divider = device(DMG::SpeedControl)
edge(divider, :clk_sys, reset: 1)
divider.set_input(:reset, 0)
measure = lambda do |**mode|
  pins = nil
  edge(divider, :clk_sys, **mode) do
    pins = read_pins(divider, :ce, :ce_n, :ce_2x)
  end
  pins
end

phases = Array.new(8) { measure.call(speedup: 0) }
raise 'wrong dot phase' unless phases.transpose[0] == [1, 0, 0, 0, 0, 0, 0, 0]
raise 'wrong half phase' unless phases.transpose[1] == [0, 0, 0, 0, 1, 0, 0, 0]
raise 'double speed count' unless phases.transpose[2].sum == 2

fast = Array.new(8) { measure.call(speedup: 1) }
raise 'lost a dot' unless fast == [[1, 0, 1]] * 8
raise 'pause leaked' unless measure.call(pause: 1) == [0, 0, 0]
puts 'PASS · eight clock edges produced one divided dot or eight fast dots.'
