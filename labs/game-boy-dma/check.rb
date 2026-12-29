# The CPU selects a source page. The Video block supplies the low eight bits.
video = device(DMG::Video, ce_cpu: 1)
edge(video, reset: 1, ce: 0)
[[0x40, 0], [0x46, 0xc0]].each do |reg, value|
  edge(video, reset: 0, cpu_sel_reg: 1, cpu_wr: 1, cpu_addr: reg, cpu_di: value)
end
640.times do |cycle|
  request, address, allowed = read_pins(video, :dma_rd, :dma_addr, :oam_cpu_allow)
  raise 'DMA address or ownership' unless [request, address, allowed] == [1, 0xc000 + cycle / 4, 0]
  # Deliberately vary data during the first three phases.
  data = cycle % 4 == 3 ? (address & 0xff) ^ 0x55 : 0xff
  edge(video, cpu_sel_reg: 0, cpu_wr: 0, dma_data: data)
end
raise 'DMA still active' unless read_pins(video, :dma_rd, :oam_cpu_allow) == [0, 1]

# Read back all forty four-byte records through the CPU interface.
160.times do |offset|
  edge(video, cpu_sel_oam: 1, cpu_addr: offset)
  raise 'wrong DMA sample phase' unless video.get_output(:cpu_do) == (offset ^ 0x55)
end
puts 'PASS · DMA held each address four cycles and sampled the final byte.'

# A hidden X coordinate still consumes one row candidate.
objects = device(DMG::Sprites, ce: 1, ce_cpu: 1, sprite_en: 1, lcd_on: 1, v_cnt: 0)
11.times do |index|
  [16, index < 10 ? 0 : 8, 3, 0].each_with_index do |byte, offset|
    edge(objects, oam_wr: 1, oam_addr_in: 4 * index + offset, oam_di: byte)
  end
end
[16, 0].each do |first_y|
  edge(objects, oam_eval_reset: 1, oam_wr: 1, oam_addr_in: 0, oam_di: first_y)
  40.times { edge(objects, oam_eval_reset: 0, oam_wr: 0, oam_eval: 1, oam_fetch: 0) }
  edge(objects, oam_eval: 0, oam_fetch: 1, h_cnt: 8)
  expected = first_y == 16 ? [0, 0] : [1, 3 * 8]
  raise 'sprite search limit' unless read_pins(objects, :sprite_fetch, :sprite_addr) == expected
end
puts 'PASS · moving a hidden sprite off the line released a slot for tile three.'
