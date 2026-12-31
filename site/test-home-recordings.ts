// Optional hardware-level check when the workspace pin or homepage traces change.
// After web:check and npm ci in quartz, run bun site/test-home-recordings.ts
// from circt-io. Pass one or more system IDs to check a subset. The complete
// run includes about 198 million 6502 clocks and a Linux boot.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { machines } from '../assets/home/recordings.js';

const web = resolve(process.env.CIRCT_WEB || '../circt-workspace/packages/circt-web');
const sharp = createRequire(resolve('quartz/package.json'))('sharp');
const { createMachine } = await import(join(web, 'widgets/machine.ts'));
const simDir = join(web, 'app/components/sim');
const { WasmIrSimulator } = await import(join(simDir, 'runtime/wasm_ir_simulator.ts'));
const { describeLocalPlan } = await import(join(simDir, 'runtime/execution_plan.ts'));
const { createWasmImportObject } = await import(join(simDir, 'controllers/runtime_controller.ts'));

async function read(path: string) {
  const file = Bun.file(join(web, path));
  if (await file.exists()) return file.bytes();
  return Bun.file(join(web, '../../examples/gameboy/software/roms', basename(path))).bytes();
}

async function pixels(screen: string, width: number, height: number) {
  const encoded = screen.split(',')[1];
  const { data, info } = await sharp(Buffer.from(encoded, 'base64')).raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height, info.channels], [width, height, 3]);
  return data;
}

async function checkGameBoy() {
  const { events, pins } = await Bun.file('assets/home/traces/game-boy.json').json();
  const hero = await Bun.file('assets/home/level-1.png').arrayBuffer();
  assert.equal(events[2].screen, 'data:image/png;base64,' + Buffer.from(hero).toString('base64'));
  const lcd = [0xddeda7, 0x99bc70, 0x486f53, 0x16302e];
  const widget = await createMachine('gameboy', read, true);
  let index = 0;
  try {
    for (const scene of ['title', 'menu', 'level1']) {
      let output = widget.apply({ type: 'reset', scene });
      for (let i = 0; i < (scene === 'level1' ? 48 : 1); i++) {
        if (i === 2 || i === 25) widget.apply({ type: 'key', source: 'input', bit: 1, down: i === 2 });
        if (i) output = widget.apply({ type: 'step' });
        const event = events[index++];
        assert.deepEqual([event.scene, event.frame], [scene, output.pins.frame]);
        const rgb = await pixels(event.screen, 160, 144);
        for (let j = 0; j < 160 * 144; j++) {
          assert.equal(
            rgb.readUIntBE(3 * j, 3),
            lcd[output.pixels[j]],
            'LCD frame ' + event.frame + ' pixel ' + j
          );
        }
        // The saved frame ends at line 148. Continue into active video
        // on line 65 of the next scanout, then sample 32 consecutive dots.
        const dots = 456 * (154 - 148 + 65) + 172;
        const trace = widget.apply({ type: 'control', name: 'dots', value: dots }).trace.slice(-32);
        assert.equal(event.rows.length, 32);
        for (const [j, row] of trace.entries()) {
          assert.equal(row.ticks, event.tick + j - 16);
          assert.deepEqual(
            pins.map((pin: string) => row.pins[pin]),
            event.rows[j],
            'LCD dot ' + row.ticks
          );
        }
      }
    }
    assert.equal(index, events.length);
  } finally {
    widget.close();
  }
}

async function checkHires(page: Uint8Array, image: string, clock: number) {
  const rgb = await pixels(image, 280, 192);
  // Decode the monochrome dot mask from the display palette. The two
  // artifact colours extend into gaps of the opposite pixel parity.
  for (let y = 0; y < 192; y++) {
    const line = (y & 7) * 1024 + ((y >> 3) & 7) * 128 + (y >> 6) * 40;
    for (let x = 0; x < 280; x++) {
      const color = rgb.readUIntBE(3 * (y * 280 + x), 3);
      const lit = color === 0xf2f2ef || color === (x % 2 ? 0x78aaff : 0xffc378);
      const bit = page[line + Math.floor(x / 7)] & (1 << (x % 7));
      if (Boolean(bit) !== lit) assert.fail('6502 clock ' + clock + ' display mismatch at ' + x + ', ' + y);
    }
  }
}

async function checkBus(id: string) {
  const { pins, events, text } = await Bun.file('assets/home/traces/' + id + '.json').json();
  const linux = id === 'risc-v',
    mos = id === 'mos-6502';
  const runner = linux ? 'riscv' : mos ? 'mos6502' : 'cpu';
  const plan = await read(
    linux ? 'assets/fixtures/riscv_linux/ir/riscv_linux.rhdp' : 'widgets/models/' + runner + '.rhdp'
  );
  const wasm = await WebAssembly.compile(await read('assets/pkg/ir_compiler_' + runner + '.wasm'));
  const sim = new WasmIrSimulator(
    new WebAssembly.Instance(wasm, createWasmImportObject()),
    describeLocalPlan(plan),
    'compiler',
    14,
    plan
  );
  let now = 0;
  function until(clock: number) {
    if (clock === now) return;
    assert.ok(clock > now, 'Non-monotone window at ' + clock);
    assert.equal(sim.runner_run_cycles(clock - now)?.cycles_run, clock - now);
    now = clock;
  }
  try {
    if (linux) {
      const { GENERATED_RUNNER_PRESETS } = await import(
        join(web, 'app/components/runner/config/generated_presets.ts')
      );
      for (const asset of GENERATED_RUNNER_PRESETS.riscv_linux.defaultAssets) {
        assert.ok(sim.runner_load_memory(await read(asset.path), Number(asset.offset)));
        if (asset.startPc) assert.ok(sim.runner_set_reset_vector(Number(asset.startPc)));
      }
      sim.reset();
    } else if (mos) {
      assert.ok(sim.runner_load_memory(await read('assets/fixtures/apple2/memory/appleiigo.rom'), 0xd000));
      const snapshot = await Bun.file(join(web, 'assets/fixtures/mos6502/memory/karateka_mem.rhdlsnap')).json();
      assert.ok(sim.runner_load_memory(Uint8Array.from(Buffer.from(snapshot.dataB64, 'base64')), 0));
      sim.reset();
      sim.poke('rdy', 1);
      sim.poke('rst', 1);
      until(1);
      sim.poke('rst', 0);
      sim.poke('ext_pc_load_data', snapshot.startPc);
      sim.poke('ext_pc_load_en', 1);
      while (now < 17 && !sim.peek('sync')) until(now + 1);
      sim.poke('ext_pc_load_en', 0);
      assert.equal(sim.peek('addr'), snapshot.startPc);
    } else {
      assert.ok(sim.runner_load_memory(await read('assets/fixtures/cpu/software/mandelbrot_80x24.bin'), 0));
      sim.reset();
      assert.equal(events.length, 80 * 24);
    }
    const commandAt = 41902080;
    for (const [index, event] of events.entries()) {
      const size = id === 'cpu8' ? 11 : 32;
      const start = event.tick - Math.floor(size / 2);
      assert.equal(event.rows.length, size);
      if (linux && now < commandAt && start >= commandAt) {
        until(commandAt);
        sim.runner_riscv_uart_receive_bytes(new TextEncoder().encode('echo 42\n'));
      }
      until(start);
      for (const row of event.rows) {
        const actual = pins.map((pin: string) => sim.peek(mos && pin === 'data' ? 'data_out' : pin) >>> 0);
        until(now + 1);
        // RAM returns the read data on the edge closing the 6502 bus cycle.
        if (mos && actual[0]) actual[2] = sim.peek('data_in');
        assert.deepEqual(actual, row, id + ' clock ' + (now - 1));
      }
      if (mos) await checkHires(sim.runner_read_memory(0x2000, 0x2000, { mapped: false }), event.screen, now);
      else if (linux) {
        assert.equal(event.value, text.charCodeAt(event.offset - 1));
        assert.deepEqual(event.rows[16].slice(0, 3), [1, 0x10000000, event.value]);
      } else assert.deepEqual(event.rows[5].slice(0, 3), [1, 0x800 + index, event.value]);
    }
    if (linux) assert.equal(Buffer.from(sim.runner_riscv_uart_tx_bytes()).toString(), text);
  } finally {
    sim.destroy();
  }
}

const selected = Bun.argv.slice(2);
for (const id of selected.length ? selected : machines.map(m => m.id)) {
  assert.ok(
    machines.some(m => m.id === id),
    'Unknown system ' + id
  );
  if (id === 'game-boy') await checkGameBoy();
  else await checkBus(id);
  console.log(id + ': all homepage signal windows and recorded output match the simulator.');
}
