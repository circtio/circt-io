expand = RV::CompressedDecoder.new
decoder = RV::Decoder.new
compressed = 0x0001 # C.NOP
# An ordinary word can start halfway through an aligned 32-bit word.
bytes = [compressed].pack('v') + echo.first(2).pack('V*')
offset = 0
[[2, ASM.nop], [4, echo[0]], [4, echo[1]]].each do |size, expected|
  fetched = bytes.byteslice(offset, 4).unpack1('V')
  drive(expand, inst_word: fetched)
  step = expand.get_output(:pc_step)
  raise "wrong instruction length at +#{offset}, expected #{size}, got #{step}" unless step == size
  inst = expand.get_output(:inst_out)
  raise 'incorrect expansion' unless inst == expected
  drive(decoder, inst: inst)
  puts "PC 0x%08x  length %d  decoded 0x%08x  rd x%d" %
       [ENTRY + offset, step, inst, decoder.get_output(:rd)]
  offset += step
end
raise 'wrong load source' unless decoder.get_output(:rs1) == 11
raise 'wrong load destination' unless decoder.get_output(:rd) == 1
raise 'load lost read enable' unless decoder.get_output(:mem_read) == 1
puts 'PASS  mixed instruction lengths preserved the load at entry + 6'
