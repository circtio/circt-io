# Drive a single tile row through the real Video fetcher.
video = device(DMG::Video, ce_cpu: 1)
edge(video, reset: 1, ce: 0)
[[0x40, 0], [0x47, 0xe4], [0x40, 0x91]].each do |reg, value|
  edge(video, reset: 0, cpu_sel_reg: 1, cpu_wr: 1, cpu_addr: reg, cpu_di: value)
end

# Tile zero at map index zero. The two planes encode 0, 1, 2, 3 twice.
vram = Array.new(8192, 0)
vram[0, 2] = [0x55, 0x33]
address = 0
requests = {}
pixels = {}
253.times do |dot|
  edge(video, ce: 1, cpu_sel_reg: 0, cpu_wr: 0, vram_data: vram.fetch(address)) do
    address = video.get_output(:vram_addr) # Data returns on the next dot.
    requests[dot] = address
    if video.get_output(:lcd_clkena) == 1
      pixels[dot] = video.get_output(:lcd_data_gb)
    end
  end
end
raise 'fetch order' unless requests.values_at(84, 86, 88, 90) == [0x1800, 0, 1, 0x1801]
raise 'valid window' unless pixels.keys == (92...252).to_a
raise 'wrong bitplane order' unless pixels.values == [0, 1, 2, 3] * 40
puts 'PASS · the fetcher emitted 160 pixels spanning all four shades.'
