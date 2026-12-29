# The original 2 KiB mandelbrot_80x24.bin, split at page boundaries.
# Omit the zero padding here so the download works without another file.
def mandelbrot_image
  image = Array.new(2048, 0)
  pages = {
    0x0000 => %w[
      f90400
    ],
    0x0100 => %w[
      020202020202020202020202020202020101010101010101
      010101010101010101010101010101010101010101010101
      0101010101010101010101010101010101
    ],
    0x0200 => %w[
      f8f8f8f8f9f9f9f9f9f9fafafafafafafafbfbfbfbfbfbfb
      fcfcfcfcfcfcfdfdfdfdfdfdfdfefefefefefeffffffffff
      ffff00000000000001010101010101020202020202020303
      0303030304040404
    ],
    0x0300 => %w[
      fbfcfcfcfdfdfefeffffff00000101010202030304040405
    ],
    0x0400 => %w[
      a0012100a0042101a05022a01823a00c24a08025a00226a0
      0027a0012140a0022141a0032142a0082143a02e215aa023
      215ba000214511432156a0002157114543f8058811422e11
      452f100e0f2148a0002144114442f8058011412e11442f10
      0e0f2147a0002149214a2146114644f8055c114955f8047f
      1149f230f904811149214b11402e114b2f100e0f21591159
      46fa0555114a55f804a1114af230f904a3114a214c11402e
      114c2f100e0f2159115946fa0555114bf14b214d114cf14c
      214e114d28114e291839214f11402e114f2f100e0f215911
      5947f80555114d28114e291849215411545521551155f804
      f81154f230f904fa1154e121521155f805081152f2302152
      115228114729183921521149552150114a55281150291879
      2150114bf14c21511151281838e121531150f8053b1153f2
      30215311532811482918392153115221491153214a114630
      2146f9046c115b2158f90560115a215811562e11572f1158
      200e0f1157302157fa057811563021561144302144f90453
      1145302145f9043ef0
    ]
  }
  pages.each do |address, hex|
    bytes = [hex.join].pack('H*').bytes
    image[address, bytes.length] = bytes
  end
  image
end

code = mandelbrot_image
if ARGV.first
  raise 'binary differs from the included image' unless File.binread(ARGV.first).bytes == code
end
board = boot(code, entry: 0)
reads = []
writes = []
trace(board, 1054) do |clock|
  address = pin(board, :mem_addr)
  if board.state == 13 # S_READ_INDIRECT
    reads << [clock, address, board.read_memory(address)]
  end
  if pin(board, :mem_write_en) == 1 && (0x0800..0x0f7f).cover?(address)
    writes << [clock, address, pin(board, :mem_data_out)]
  end
  raise 'early pixel' if clock == 1053 && board.read_memory(0x0800) != 0
end

reads.each { |clock, addr, byte| puts format('%4d  read $%04X = $%02X', clock, addr, byte) }
raise 'coordinate reads' unless reads.take(2) == [[173, 0x0300, 0xfb], [223, 0x0200, 0xf8]]
raise 'magnitude lookup' unless reads.last == [992, 0x0159, 0]
raise 'squares or sum' unless [0x4d, 0x4e, 0x4f].map { |a| board.read_memory(a) } == [64, 25, 89]
raise "first pixel write #{writes.inspect}" unless writes == [[1053, 0x0800, '#'.ord]]
raise 'first pixel commit' unless board.read_memory(0x0800) == '#'.ord && !board.halted
puts 'PASS first pixel escapes, # committed at clock 1054'
