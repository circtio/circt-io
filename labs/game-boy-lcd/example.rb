require 'circt/examples/gameboy'

video = CIRCT::Examples::GameBoy::Video.new
video.cache_combinational_behavior!(static_expressions: true)
video.set_input(:ce_cpu, 1)

def clock(video, **pins)
  pins.each { |pin, value| video.set_input(pin, value) }
  video.set_input(:clk, 0)
  video.propagate
  yield if block_given?
  video.set_input(:clk, 1)
  video.propagate
end

clock(video, reset: 1, ce: 0)
video.set_input(:reset, 0)
# Disable the display, set BGP, then start the background.
[[0x40, 0], [0x47, 0xe6], [0x40, 0x91]].each do |address, value|
  clock(video, cpu_sel_reg: 1, cpu_wr: 1,
        cpu_addr: address, cpu_di: value)
end
video.set_input(:cpu_wr, 0)
video.set_input(:cpu_sel_reg, 0)

ram = Array.new(8192, 0)
ram[0, 16] = [0x55] * 16
address = 0
pixels = {}
# The short startup line skips sprite search.
453.times do |dot|
  clock(video, ce: 1, vram_data: ram.fetch(address)) do
    address = video.get_output(:vram_addr) # for the next dot
    if video.get_output(:lcd_clkena) == 1
      pixels[dot] = video.get_output(:lcd_data_gb)
    end
  end
end

raise 'wrong window' unless pixels.keys == (92...252).to_a
raise 'wrong shades' unless pixels.values == [2, 3] * 80
puts "Dots 92–251. #{pixels.size} alternating pixels."
