# Isolate the divider so that both internal phases are observable.
timing = Apple::TimingGenerator.new('timing')
{ text_mode: 1, page2: 0, hires: 0 }.each { |k, v| timing.set_input(k, v) }
previous = 0
starts = []
1.upto(96) do |tick|
  pulse_chip(timing)
  phase = timing.get_output(:phi0)
  raise 'phase pipeline' unless phase == previous
  previous = timing.get_output(:pre_phi0)
  starts << tick if phase == 0 && previous == 1
end
raise 'missing phases' unless starts.length >= 5
raise 'period changed' unless starts.each_cons(2).all? { |a, b| b - a == 14 }

# Exercise page selection without advancing H or V.
def video_address(timing, page, hires)
  timing.set_input(:page2, page)
  timing.set_input(:hires, hires)
  timing.propagate
  timing.get_output(:video_address)
end
text = [0, 1].map { |page| video_address(timing, page, 0) }
graphics = [0, 1].map { |page| video_address(timing, page, 1) }
raise 'text page' unless (text[0] ^ text[1]) == 0x0c00
raise 'graphics page' unless (graphics[0] ^ graphics[1]) == 0x6000

# Set and clear the first external annunciator using BIT absolute.
set_switch = 0x59
code = ECHO.first(3) + [0x2c, set_switch, 0xc0, 0x2c, 0x58, 0xc0, 0x4c, 9, 2]
levels = []
run_board(code, ticks: 220, scans: []) do |_t, board, _memory|
  value = board.get_output(:an)
  levels << value if value != levels.last
end
raise 'annunciator never set' unless levels == [0, 1, 0]
puts "PASS phase starts #{starts.inspect}, annunciator #{levels.inspect}"
