# These offsets refer to the repository's flat xv6_kernel.bin at ENTRY.
# Optional argument: path to that file in the matching examples checkout.
words = {
  0x0ac0 => 0x0007_4783, 0x0ac4 => 0x0207_f793, 0x0ac8 => 0xfe07_8ce3,
  0x0ad4 => 0x00a7_8023, 0x0afc => 0x0057_c783, 0x0b0c => 0x0007_c503
}
if ARGV.first
  binary = File.binread(ARGV.first)
  words.each do |offset, word|
    raise "image mismatch at #{offset}" unless binary.byteslice(offset, 4).unpack1('V') == word
  end
end

decoder = RV::Decoder.new
imm = RV::ImmGen.new
def fields(decoder, imm, word)
  drive(decoder, inst: word)
  drive(imm, inst: word)
  %i[mem_read mem_write funct3 rs1].map { |pin| decoder.get_output(pin) } +
    [imm.get_output(:imm)]
end

# Kernel registers differ from the polling image, but the device must agree.
input_base = UART
[[0x0afc, input_base, 5], [0x0b0c, input_base, 0], [0x0ac0, UART + 5, 5]].each do |off, base, expected|
  read, write, size, source, displacement = fields(decoder, imm, words.fetch(off))
  raise 'wrong load' unless [read, write, size] == [1, 0, RV::Funct3::BYTE_U]
  unless base + displacement == UART + expected
    raise format('wrong UART read address, expected 0x%08x, got 0x%08x', UART + expected, base + displacement)
  end
  puts '0x%08x  x%d + %d  reads 0x%08x' % [ENTRY + off, source, displacement, base + displacement]
end
drive(imm, inst: words.fetch(0x0ac4))
raise 'wrong TX mask' unless imm.get_output(:imm) == 32
drive(imm, inst: words.fetch(0x0ac8))
raise 'wrong retry PC' unless (0x0ac8 + imm.get_output(:imm)) & 0xffff_ffff == 0x0ac0
store = fields(decoder, imm, words.fetch(0x0ad4))
raise 'wrong transmit register' unless store == [0, 1, RV::Funct3::BYTE, 15, 0]
raise 'wrong argument register' unless decoder.get_output(:rs2) == 10
puts 'PASS  xv6 reads status and data, retries at uartputc + 24 and writes x10'

# Optional second path: inspect the supplied xv6_fs.img without mounting it.
# The three programs keep their executable segments in direct blocks.
if ARGV[1]
  disk = File.binread(ARGV[1])
  block_size = 1024
  magic, blocks, _, _, _, _, istart, = disk.byteslice(block_size, 32).unpack('V8')
  raise 'wrong filesystem' unless magic == 0x1020_3040 && blocks * block_size == disk.bytesize
  direct = lambda do |number|
    location = istart * block_size + number * 64
    size, *addresses = disk.byteslice(location + 8, 52).unpack('V13')
    addresses.reject(&:zero?).map { |b| disk.byteslice(b * block_size, block_size) }.join.byteslice(0, size)
  end
  directory = {}
  direct.call(1).scan(/.{16}/m).each do |entry|
    number, name = entry.unpack('vZ14')
    directory[name] = number unless number.zero?
  end

  %w[init sh echo].each do |name|
    number = directory.fetch(name)
    elf = direct.call(number)
    raise 'expected ELF32 for RISC-V' unless elf.start_with?("\x7fELF\x01\x01") &&
                                           elf.byteslice(18, 2).unpack1('v') == 243
    entry, phoff = elf.byteslice(24, 8).unpack('V2')
    stride, count = elf.byteslice(42, 4).unpack('v2')
    headers = count.times.map { |i| elf.byteslice(phoff + i * stride, 32).unpack('V8') }
    segment = headers.find { |type, _, va, _, n| type == 1 && entry.between?(va, va + n - 1) }
    raise 'missing loadable entry' unless segment
    _, file_offset, base, _, length = segment
    code = elf.byteslice(file_offset, length)
    raise 'segment extends beyond direct blocks' unless code.bytesize == length
    puts '%s  inode %d  entry 0x%08x  file offset 0x%x' % [name, number, entry, file_offset]
    wrappers = { 'sh' => { 0x1320 => 1, 0x1338 => 3, 0x1350 => 5, 0x1380 => 7 },
                 'echo' => { 0x040c => 16 } }
    wrappers.fetch(name, {}).each do |pc, syscall|
      setup, call = code.byteslice(pc - base, 8).unpack('V2')
      raise 'wrong system call' unless setup == ASM.addi(17, 0, syscall) && call == ASM.ecall
      puts '  PC 0x%04x  x17 = %d  ECALL at 0x%04x' % [pc, syscall, pc + 4]
    end
    # Verify the PC-relative calls using the core's immediate generator.
    calls = { 'sh' => { 0x11a0 => 0x1350, 0xc0 => 0x1320, 0xf58 => 0x1338, 0x160 => 0x1380 },
              'echo' => { 0x80 => 0x40c, 0xa0 => 0x40c } }
    calls.fetch(name, {}).each do |pc, target|
      upper, jump = code.byteslice(pc - base, 8).unpack('V2')
      raise 'expected AUIPC and JALR' unless (upper & 127) == 0x17 && (jump & 127) == 0x67
      raise 'mismatched link register' unless ((upper >> 7) & 31) == ((jump >> 15) & 31)
      drive(imm, inst: upper)
      address = pc + imm.get_output(:imm)
      drive(imm, inst: jump)
      address = (address + imm.get_output(:imm)) & 0xffff_fffe
      raise 'call target mismatch' unless address == target
      puts '  Call at 0x%04x reaches 0x%04x' % [pc, address]
    end
  end
  puts 'PASS  init, sh and echo found on disk with expected shell and write wrappers'
end
