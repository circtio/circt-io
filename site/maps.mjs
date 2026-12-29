// Layout is independent of the source contracts in books/*.mjs. The first
// and last point of every path are ports on the named blocks. Intermediate
// coordinates place lanes explicitly so a wire never runs through a block.
// Columns have centers 160, 480 and 800. Rows have centers 86, 240 and 394.
export const layouts = {
  foundations: {
    focus: 'pc', timing: 'CPU8 · rising edge',
    cells: [
      ['next', 'Next PC', '16-bit selection'], ['pc', 'PC', '16 bits · load'], ['pointer', 'Pointer', 'Two 8-bit latches'],
      ['control', 'Control', 'State and enables'], ['address', 'Select', '16-bit address'], ['memory', 'RAM', '$0000–$FFFF'],
      ['decoder', 'Decode', 'Instruction length'], ['ir', 'IR', '8-bit registers'], ['acc', 'ACC', '8-bit data']
    ],
    routes: [
      ['pc', 'address', ['s','n'], 'PC · 16', 16],
      ['address', 'memory', ['e','w'], 'Addr · 16', 16],
      ['memory', 'ir', ['s-64',[736,315],[534,315],'n+54'], 'Read · 8', 8],
      ['ir', 'decoder', ['w','e'], 'Opcode', 8],
      ['decoder', 'control', ['n','s'], 'Op'],
      ['control', 'address', ['e','w'], 'Select'],
      ['control', 'ir', ['s+70',[230,311],[410,311],'n-70'], 'Enables'],
      ['pc', 'next', ['w-17','e-17'], 'PC · 16', 16],
      ['decoder', 'next', ['w',[23,394],[23,86],'w'], 'Length · 2', 2, [70,162]],
      ['control', 'next', ['n','s'], 'Advance', 1],
      ['next', 'pc', ['e+17','w+17'], 'Next · 16', 16],
      ['ir', 'acc', ['e','w'], 'Operand', 8],
      ['acc', 'memory', ['n+48','s+48'], 'Write · 8', 8],
      ['memory', 'pointer', ['n','s'], 'Hi / lo', 8],
      ['pointer', 'address', ['w+18',[636,104],[636,166],[550,166],'n+70'], 'Target', 16, [673,143]]
    ]
  },
  cpu8: {
    focus: 'memory', timing: 'CPU8 · rising edge',
    cells: [
      ['counter', 'PC / SP', 'PC 16 · SP 8'], ['bus', 'Address', '16-bit selector'], ['display', 'Display', '80 × 24 bytes'],
      ['control', 'Control', 'Sequencer'], null, ['memory', 'RAM', '$0000–$FFFF'],
      ['decoder', 'Decode', 'Opcode and Z'], ['zero', 'Z', '1-bit register'], ['alu', 'ALU', '8-bit datapath']
    ],
    routes: [
      ['memory','decoder',['w+18',[313,258],[313,376],'e-18'],'Opcode · 8',8,[372,278]],
      ['decoder','control',['n','s'],'Decode'],
      ['control','counter',['n','s'],'PC load'],
      ['counter','bus',['e','w'],'PC / SP'],
      ['control','bus',['e-21',[417,219],'s-63'],'Select',undefined,[367,204]],
      ['bus','memory',['e',[635,86],[635,220],'w-20'],'Addr · 16',16,[682,163]],
      ['control','memory',['e','w'],'R / W',undefined,[486,225]],
      ['memory','alu',['s-52','n-52'],'Read · 8',8,[698,319]],
      ['control','alu',['e+24',[294,264],[294,316],[641,316],[641,378],'w-16'],'Load ACC',1,[462,301]],
      ['alu','zero',['w+14','e+14'],'Zero test',1],
      ['zero','decoder',['w+14','e+14'],'Z',1],
      ['alu','memory',['n+45','s+45'],'Store · 8',8],
      ['memory','display',['n','s'],'Text RAM']
    ]
  },
  'mos-6502': {
    focus: 'control', timing: 'MOS 6502 · model clocks',
    cells: [
      ['memory', 'Memory', '64 KiB bus'], ['instruction', 'IR', 'Opcode + operands'], ['decoder', 'Decode', 'Mode and operation'],
      ['bus', 'Bus mux', '16-bit address'], ['address', 'Address', 'Base + index'], ['control', 'Control', 'Clocked sequencer'],
      ['datapath', 'ALU', 'A · X · Y'], ['flags', 'P', '8-bit register'], ['pointers', 'PC / SP', 'PC 16 · SP 8']
    ],
    routes: [
      ['memory','instruction',['e','w'],'Byte · 8',8],
      ['instruction','decoder',['e','w'],'Opcode',8],
      ['decoder','control',['s','n'],'Mode'],
      ['control','instruction',['n-63',[737,165],[542,165],'s+62'],'Enables'],
      ['control','pointers',['s','n'],'PC / SP'],
      ['pointers','bus',['s',[800,457],[33,457],[33,260],'w+20'],'PC or stack'],
      ['instruction','address',['s-42','n-42'],'Operand',16],
      ['datapath','address',['n+57',[217,312],[415,312],'s-65'],'X / Y',8],
      ['address','bus',['w','e'],'Addr · 16',16],
      ['address','pointers',['s+60',[540,324],[740,324],'n-60'],'Target',16],
      ['control','bus',['w-22',[640,218],[640,187],[216,187],'n+56'],'Bus control',undefined,[337,174]],
      ['bus','memory',['n-35','s-35'],'R / W'],
      ['memory','datapath',['w',[12,86],[12,394],'w'],'Data · 8',8,[66,160]],
      ['datapath','bus',['n-32','s-32'],'Store',8],
      ['datapath','flags',['e-16','w-16'],'Flags'],
      ['flags','control',['n',[480,300],[724,300],'s-76'],'Branch',1],
      ['flags','datapath',['w+18','e+18'],'C / D']
    ]
  },
  'apple-ii': {
    focus: 'decode', timing: 'Apple II · 14.31818 MHz',
    cells: [
      ['timing', 'Timing', 'Master clock'], ['cpu', '6502', 'PC · registers · bus'], ['keyboard', 'PS/2', 'Receiver + latch'],
      ['memory', 'Memory', 'CPU and video'], ['decode', 'Decode', 'I/O and read mux'], ['speaker', 'Speaker', '1-bit output'],
      ['video', 'Video', 'Scan and shift'], ['disk', 'Disk II', 'Slot 6'], null
    ],
    routes: [
      ['timing','cpu',['e','w'],'Clock'],
      ['timing','memory',['s-26','n-26'],'Scan'],
      ['timing','video',['w',[22,86],[22,394],'w'],'Timing',undefined,[65,321]],
      ['cpu','memory',['s-78',[402,165],[232,165],'n+72'],'Addr / data / WE'],
      ['memory','video',['s','n'],'Byte · 8',8],
      ['memory','decode',['e','w'],'Byte · 8',8],
      ['cpu','decode',['s-34','n-34'],'Addr · 16',16,[397,185]],
      ['decode','cpu',['n+48','s+48'],'Read · 8',8,[487,163]],
      ['keyboard','decode',['s-45',[755,154],[550,154],'n+70'],'Key · 8',8],
      ['decode','keyboard',['n+85',[565,182],[835,182],'s+35'],'Ack',1],
      ['decode','video',['s-73',[407,319],[244,319],'n+84'],'Mode'],
      ['decode','speaker',['e','w'],'Toggle',1],
      ['decode','disk',['s-9','n-9'],'Select',undefined,[437,337]],
      ['disk','decode',['n+37','s+37'],'Byte · 8',8]
    ]
  },
  'game-boy': {
    focus: 'cpu', timing: 'Game Boy · LCD dots',
    cells: [
      ['clock', 'Clock', 'Clock enables'], ['cpu', 'SM83', 'PC · SP · registers'], ['irq', 'IF / IE', 'IF and IE · 5 sources'],
      ['rom', 'ROM', '$FF50 boot switch'], ['decode', 'Decode', 'Read mux'], ['io', 'I/O', 'Timers · joypad · APU'],
      ['ram', 'RAM', 'CPU and PPU ports'], ['video', 'PPU', 'Tile and pixel path', 'Pixel processor'], ['lcd', 'LCD', '160 × 144']
    ],
    routes: [
      ['clock','cpu',['e','w'],'Enable',1],
      ['cpu','decode',['s-60','n-60'],'Addr / data'],
      ['decode','cpu',['n+46','s+46'],'Read · 8',8],
      ['irq','cpu',['w','e'],'IRQ'],
      ['decode','rom',['w-16','e-16'],'Address'],
      ['rom','decode',['e+17','w+17'],'Byte · 8',8],
      ['decode','ram',['s-70',[410,321],[208,321],'n+48'],'CPU port'],
      ['ram','video',['e-16','w-16'],'Tile · 8',8],
      ['video','ram',['w+17','e+17'],'Address'],
      ['decode','video',['s','n'],'LCD regs'],
      ['video','lcd',['e','w'],'Pixels'],
      ['decode','io',['e-16','w-16'],'Writes'],
      ['io','decode',['w+17','e+17'],'Read · 8',8],
      ['io','irq',['n','s'],'Requests'],
      ['video','irq',['s+80',[560,458],[939,458],[939,86],'e'],'VBlank / STAT']
    ]
  },
  'risc-v': {
    focus: 'fetch', timing: 'RV32 · rising edge',
    cells: [
      ['memory', 'Memory', 'Code and data', 'Main memory'], ['fetch', 'Fetch', 'PC and expansion'], ['decode', 'Decode', 'Fields and control'],
      ['mmu', 'MMU', 'Sv32 and access'], ['execute', 'Execute', 'ALU and branch', 'Execution'], ['regs', 'Registers', '32 × 32 bits', 'Register file'],
      ['uart', 'UART', 'Serial I/O', 'UART'], ['plic', 'PLIC', 'External sources', 'PLIC'], ['trap', 'Traps', 'Privilege and CSRs', 'Trap control']
    ],
    routes: [
      ['fetch','memory',['w-17','e-17'],'PC · 32',32],
      ['memory','fetch',['e+17','w+17'],'Word · 32',32],
      ['fetch','decode',['e','w'],'Inst · 32',32],
      ['decode','regs',['s','n'],'Index · 5',5],
      ['regs','execute',['w','e'],'Data · 32',32],
      ['execute','mmu',['w','e'],'VA · 32',32],
      ['mmu','memory',['n','s'],'PA · 32',32],
      ['mmu','uart',['s','n'],'MMIO · 8',8],
      ['uart','plic',['e','w'],'IRQ',1],
      ['plic','trap',['e','w'],'IRQ',1],
      ['trap','fetch',['e',[935,394],[935,28],[480,28],'n'],'Vector · 32',32]
    ]
  }
};
