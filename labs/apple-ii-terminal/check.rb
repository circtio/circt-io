row_mask = 0x80
code = TERMINAL.dup
code[38] = row_mask
writes = []
previous_we = 0
speaker = []
memory = run_board(code, ticks: 2290, scans: SCANS) do |t, board, ram|
  we = board.get_output(:ram_we)
  if we == 1 && previous_we == 0
    writes << [board.get_output(:ram_addr), board.get_output(:d)]
  end
  previous_we = we
  level = board.get_output(:speaker)
  speaker << level if level != speaker.last
  if t == 1662
    pointer = ram[0] | (ram[1] << 8)
    raise format('row pointer $%04X', pointer) unless pointer == text_address(1, 0)
  end
end
expected = [[0, 0], [1, 4], [0x425, 0xbe], [0x426, 0xc1],
            [0x427, 0xc2], [0, 0x80], [0x480, 0xb2]]
raise 'unexpected write sequence' unless writes == expected
raise 'speaker transition' unless speaker == [0, 1]
raise 'row nine changed' unless memory[text_address(8, 0)].zero?
puts 'PASS pointer $0480, one speaker transition, >AB on row one and 2 on row two'
