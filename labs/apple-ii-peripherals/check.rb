# Test the controller with known ROM and track bytes before the board run.
holder = initialize_board
holder.load_disk_boot_rom([0xa9, 0x35])
holder.load_disk_track(17, [0xd5, 0xaa, 0x96])
disk = holder.disk_controller
{ reset: 1, clk_2m: 0, pre_phase_zero: 0, device_select: 0, io_select: 0,
  a: 0, d_in: 0, ram_we: 0, ram_write_addr: 0, ram_di: 0 }.each { |k, v| disk.set_input(k, v) }
pulse_chip(disk)
disk.set_input(:reset, 0)
raise 'reset track' unless disk.get_output(:track) == 17
disk.set_input(:io_select, 1)
disk.set_input(:a, 0xc601)
disk.propagate
raise 'slot ROM' unless disk.get_output(:d_out) == 0x35
disk.set_input(:io_select, 0)

def access(disk, address)
  disk.set_input(:a, address)
  disk.set_input(:device_select, 1)
  disk.set_input(:pre_phase_zero, 1)
  disk.set_input(:clk_2m, 0)
  pulse_chip(disk)
  data = disk.get_output(:d_out)
  disk.set_input(:clk_2m, 1)
  pulse_chip(disk)
  data
end

motor_on = 0xc0e9
access(disk, motor_on)
raise 'drive 1 stayed off' unless disk.get_output(:d1_active) == 1
access(disk, 0xc0eb)
raise 'drive select' unless [disk.get_output(:d1_active), disk.get_output(:d2_active)] == [0, 1]
stream = Array.new(5) { access(disk, 0xc0ec) }
raise "track read #{stream.inspect}" unless stream == [0xd5, 0, 0xaa, 0, 0x96]
access(disk, 0xc0e8)
raise 'motor stop' unless disk.get_output(:d2_active).zero?

# Alternate input paths. Use BIT to access the strobe ports, then LDA
# from an address with no dedicated data source.
service = [0x2c, 0x40, 0xc0, 0x2c, 0x70, 0xc0, 0xad, 0, 0xc8, 0x4c, 9, 2]
strobes = []
run_board(service, ticks: 225, scans: []) do |t, board, _|
  board.set_input(:pd, 0x5a) if t == 1
  strobes << :stb if board.get_output(:stb) == 1
  strobes << :paddle if board.get_output(:pdl_strobe) == 1
  raise 'peripheral input' if t == 225 && board.get_output(:a_debug) != 0x5a
end
raise 'service strobes' unless strobes.uniq == [:stb, :paddle]

# Use the diagnostic on a fresh board. No ROM or track image is installed.
speaker = []
selects = {}
drives = []
memory = run_board(DIAGNOSTIC, ticks: 2150, gameport: 1) do |_t, board, _|
  level = board.get_output(:speaker)
  speaker << level if level != speaker.last
  motor = board.disk_controller.get_output(:d1_active)
  drives << motor if motor != drives.last
  address = board.get_output(:ram_addr)
  if [0xc600, 0xc0e9, 0xc0ec, 0xc0e8].include?(address)
    selects[address] = [board.get_output(:io_select), board.get_output(:device_select)]
  end
end
raise 'ROM select' unless selects[0xc600] == [0x40, 0]
raise 'device select' unless selects.values_at(0xc0e9, 0xc0ec, 0xc0e8) == [[0, 0x40]] * 3
raise 'speaker edges' unless speaker == [0, 1, 0]
raise "motor edges #{drives.inspect}" unless drives == [0, 1, 0]
raise 'diagnostic results' unless memory[0x300, 3] == [0x80, 0, 0]
puts 'PASS drive select, ROM and track bytes, slot strobes, game port and speaker'
