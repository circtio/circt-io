// The homepage replays samples from the circt-web runners. Each event has a
// contiguous window of pins centred on tick. Adjacent events can be many
// clocks apart, so clock stepping never crosses a window boundary.
// CPU8 records every display write. The 6502 and Game Boy pair selected
// display captures with bus or LCD signals. Linux offsets count UART bytes.
export const machines = [
  {
    id: 'cpu8',
    key: 'cpu',
    name: 'CPU8',
    task: 'Mandelbrot',
    demo: 'mandelbrot',
    heading: 'Text display',
    sub: '80 × 24',
    range: 'Cell',
    unit: 'clock',
    step: 'cell',
    rate: 225,
    widths: [1, 16, 8, 1, 16],
    start: 986,
    tips: [
      'When this signal is high, the next clock edge writes a byte.',
      'The 1,920 display cells occupy addresses $0800–$0F7F.',
      'The processor writes one character to display memory at a time.',
      'When this signal is high, the processor reads memory.',
      'The program counter addresses the current instruction.'
    ]
  },
  {
    id: 'mos-6502',
    key: 'mos6502',
    name: 'MOS 6502',
    task: 'Karateka',
    heading: 'High-resolution display',
    sub: '280 × 192',
    range: 'Picture',
    unit: 'clock',
    step: 'picture',
    rate: 9,
    widths: [1, 16, 8, 1, 16, 8, 8, 8],
    tips: [
      'The 6502 drives R/W high to read and low to write.',
      'The address bus selects a byte in the 64 KiB address space.',
      'This is the byte that the processor reads or writes.',
      'SYNC goes high when the processor fetches an opcode.',
      'The program counter holds the address of the next byte of the program.',
      'The accumulator holds the result of the last load or calculation.',
      'The X register provides an offset for indexed addressing.',
      'The Y register provides an offset for indexed addressing.'
    ]
  },
  {
    id: 'game-boy',
    key: 'gameboy',
    name: 'Game Boy',
    task: 'Prince of Persia',
    heading: 'LCD output',
    sub: '160 × 144',
    range: 'Frame',
    unit: 'dot',
    step: 'frame',
    rate: 16,
    widths: [1, 2, 2, 1, 16, 8, 8, 8],
    start: 2,
    tips: [
      'The LCD controller moves on by one dot when this signal is high.',
      'Mode 3 transfers pixels. Mode 0 is horizontal blanking.',
      'Each pixel is a two-bit value that selects one of four shades.',
      'The LCD takes a pixel only when this signal is high.',
      'The program counter holds the address of the current instruction.',
      'A button that is pressed makes its bit 0. Right is bit 0.',
      'The instruction register holds the current opcode.',
      'LY counts scanlines from 0 to 153. The first 144 lines are visible.'
    ]
  },
  {
    id: 'risc-v',
    key: 'riscv',
    name: 'RISC-V',
    task: 'Linux',
    runner: 'riscv_linux',
    demo: 'linux',
    book: 'risc-v-linux',
    heading: 'Serial console',
    sub: 'RV32 · UART',
    range: 'Byte',
    unit: 'clock',
    step: 'write',
    rate: 7,
    widths: [1, 32, 32, 1, 32],
    start: 5,
    tips: [
      'A store to the UART sends the next byte of console output.',
      'The serial driver writes to the UART at 0x10000000.',
      'The low eight bits of the store carry the byte sent to the console.',
      'This signal is high while the processor loads a value.',
      'The program counter holds the address of the current instruction.'
    ]
  }
];

export function simulator(board, view = 'simulation') {
  const query = new URLSearchParams({ runner: board.runner ?? board.key });
  if (board.demo) query.set('demo', board.demo);
  if (view !== 'simulation') query.set('view', view);
  return '/simulator/?' + query;
}

function checkpoints(id, { events, text, cues }) {
  if (cues) return cues;
  if (id === 'cpu8')
    return [
      [0, 'First write'],
      [479, 'Row 6'],
      [986, 'Row 13'],
      [1439, 'Row 18'],
      [1919, 'Last write']
    ];
  if (id === 'game-boy')
    return [
      [0, 'Title'],
      [1, 'Menu'],
      [2, 'Level 1'],
      [4, 'Right held'],
      [27, 'Right released']
    ];
  const markers = [
    ['Linux version', 'Kernel banner'],
    ['legacy bootconsole', 'Early console'],
    ['Zone ranges', 'Memory map'],
    ['mapped 32', 'Interrupts'],
    ['ttyS0 at', 'Serial driver'],
    ['Run /sbin/init', 'Init process'],
    ['/ # echo 42', 'Shell command'],
    ['42\r\n/ #', 'Shell output']
  ];
  return markers
    .map(([match, title]) => {
      const offset = text.indexOf(match);
      return [offset < 0 ? -1 : events.findIndex(e => e.offset >= offset + match.length), title];
    })
    .filter(([index]) => index >= 0);
}

const recordings = new Map();
export function loadRecording(id) {
  if (!recordings.has(id)) {
    const request = fetch(new URL('./traces/' + id + '.json', import.meta.url))
      .then(async response => {
        if (!response.ok) throw new Error(response.statusText);
        const data = await response.json();
        data.cues = checkpoints(id, data);
        if (id === 'cpu8') {
          const display = data.events.map(event => String.fromCharCode(event.value)).join('');
          data.lines = display.match(/.{80}/g);
        }
        return data;
      })
      .catch(error => {
        recordings.delete(id);
        throw error;
      });
    recordings.set(id, request);
  }
  return recordings.get(id);
}
