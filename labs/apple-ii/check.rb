# Check all 24 rows without relying on color or glyph output.
row_step = 0x80
starts = Array.new(24) { |row| 0x0400 + (row % 8) * row_step + (row / 8) * 40 }
raise format('row two starts at $%04X', starts[1]) unless starts[1] == 0x0480
cells = starts.flat_map { |start| (start...(start + 40)).to_a }
holes = (0x0400...0x0800).to_a - cells
raise 'overlapping rows' unless cells.uniq.size == 960
raise 'unexpected holes' unless holes.size == 64 && holes.first(8) == (0x0478..0x047f).to_a
raise 'row nine' unless starts[8] == 0x0428

# Verify a visible scan line against the timing circuit itself.
timing = Apple::TimingGenerator.new('scan').cache_combinational_behavior!(static_expressions: true)
{ page2: 0, text_mode: 1, hires: 0 }.each { |k, v| timing.set_input(k, v) }
line = []
1.upto(7000) do |t|
  pulse_chip(timing)
  next unless timing.get_output(:blank).zero?

  address = timing.get_output(:video_address)
  line << [t, address] unless line.last&.last == address
  break if line.size == 41
end
raise 'scan order' unless line.first(40).map(&:last) == (0x0400..0x0427).to_a
raise 'next scan line' unless line[40]&.last == 0x0400
puts "First visible line starts at tick #{line.first.first}, next at #{line.last.first}"

# Address the separate font ROM just as the text shifter would.
rom = Apple::CharacterROM.new('font')
def glyph(rom, byte)
  Array.new(8) do |line|
    rom.set_input(:addr, ((byte & 0x3f) << 3) | line)
    rom.propagate
    rom.get_output(:dout)
  end
end
rows = glyph(rom, 0xc1)
raise 'A glyph' unless rows == [4, 10, 17, 17, 31, 17, 17, 0]
raise 'attributes changed ROM address' unless rows == glyph(rom, 0x41)

# Keep the graphics pipeline enabled and feed a fixed byte on each load.
video = Apple::VideoGenerator.new('video')
{ clk_7m: 0, ax: 1, cas_n: 0, text_mode: 0, page2: 0, hires_mode: 1,
  mixed_mode: 0, h0: 0, va: 0, vb: 0, vc: 0, v2: 0, v4: 0, blank: 0,
  ldps_n: 0, ld194: 0, dl: 0x7f, flash_clk: 0 }.each { |k, v| video.set_input(k, v) }
def sample_video(video, inputs)
  inputs.each { |pin, value| video.set_input(pin, value) }
  6.times { pulse_chip(video) }
  %i[hires color_line video].map { |pin| video.get_output(pin) }
end
raise 'high resolution' unless sample_video(video, {}) == [1, 1, 1]
raise 'blanking' unless sample_video(video, blank: 1) == [1, 1, 0]
raise 'low resolution' unless sample_video(video, blank: 0, hires_mode: 0) == [0, 1, 1]
raise 'mixed text' unless sample_video(video, mixed_mode: 1, v2: 1, v4: 1, dl: 0xc1) == [0, 0, 0]
raise 'text' unless sample_video(video, mixed_mode: 0, text_mode: 1) == [0, 0, 0]
puts rows.map { |row| format('%05b', row).tr('01', '.#') }
puts 'PASS 960 cells, 64 holes, A glyph and five video modes'
