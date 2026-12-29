// Run from circt-io after web:check with bun site/test-recordings.ts.
// CIRCT_WEB can point at another prepared circt-web checkout.
import assert from 'node:assert/strict';
import { basename, join, resolve } from 'node:path';
import { cpu8, gameBoy, regionAt, valueAt } from '../assets/essays/recordings.js';

const web = resolve(process.env.CIRCT_WEB || '../circt-workspace/packages/circt-web');
const { createMachine } = await import(join(web, 'widgets/machine.ts'));

async function read(path: string) {
  const asset = Bun.file(join(web, path));
  if (await asset.exists()) return asset.bytes();
  // A workspace can keep the two optional media files outside the web package.
  if (['pop.gb', 'dmg_boot.bin'].includes(basename(path))) {
    return Bun.file(join(web, '../../examples/gameboy/software/roms', basename(path))).bytes();
  }
  throw new Error('Missing ' + asset.name + '. Prepare the web assets with web:check first.');
}

async function checkCPU() {
  // The widget steps by instruction. Open its Wasm and plan separately
  // so we can inspect each individual clock, including transient bus enables.
  const simDir = join(web, 'app/components/sim');
  const { WasmIrSimulator } = await import(join(simDir, 'runtime/wasm_ir_simulator.ts'));
  const { describeLocalPlan } = await import(join(simDir, 'runtime/execution_plan.ts'));
  const { createWasmImportObject } = await import(join(simDir, 'controllers/runtime_controller.ts'));
  const plan = await read('widgets/models/cpu.rhdp');
  const wasm = await WebAssembly.compile(await read('assets/pkg/ir_interpreter.wasm'));
  const instance = new WebAssembly.Instance(wasm, createWasmImportObject());
  const sim = new WasmIrSimulator(instance, describeLocalPlan(plan), 'interpreter', undefined, plan);
  const widget = await createMachine('cpu', read);
  const { pc, address, read: reads, write, state, recordings } = cpu8;
  try {
    const defaults = widget.current().pins;
    assert.deepEqual([defaults.lhs, defaults.rhs], [5, 3], 'CPU8 startup operands');
    for (const lhs of [5, 253] as const) {
      const run = recordings[lhs];
      const program = Uint8Array.of(0xa0, lhs, 0x2e, 0xa0, 3, 0x3e, 0x2f, 0xf0);
      assert.ok(sim.runner_load_memory(program, 0x20));
      assert.ok(sim.runner_load_memory(Uint8Array.of(0, 0), 0x0e));
      assert.ok(sim.runner_set_reset_vector(0x20));
      sim.reset();
      widget.apply({ type: 'reset', lhs, rhs: 3 });

      for (let t = 0; t <= 21; t++) {
        const label = 'CPU8 ' + lhs + ' + 3 at clock ' + t;
        if (t) assert.equal(sim.runner_run_cycles(1)?.cycles_run, 1, label);
        const pins = {
          pc_out: valueAt(pc, t), acc_out: valueAt(run.acc, t), zero: valueAt(run.zero, t),
          temp: valueAt(run.temp, t), result: valueAt(run.result, t), halted: Number(t === 21)
        };
        const signals = {
          pc_out: pins.pc_out, acc_out: pins.acc_out, zero_flag_out: pins.zero, halted: pins.halted,
          mem_addr: address[t], mem_data_out: pins.acc_out, mem_read_en: valueAt(reads, t),
          mem_write_en: valueAt(write, t), state_out: state[t]
        };
        for (const [name, value] of Object.entries(signals)) {
          assert.equal(sim.peek(name), value, label + ' / ' + name);
        }
        assert.deepEqual([...sim.runner_read_memory(0x0e, 2)], [pins.temp, pins.result], label + ' / RAM');
        if ([5, 8, 12, 16, 19, 21].includes(t)) {
          const sample = widget.apply({ type: 'step' });
          assert.equal(sample.ticks, t, label + ' / instruction length');
          for (const [name, value] of Object.entries(pins)) {
            assert.equal(sample.pins[name], value, label + ' / widget ' + name);
          }
        }
      }
    }
  } finally {
    widget.close();
    sim.destroy();
  }
  console.log('CPU8 recordings match both 21-clock runs and all 12 instruction boundaries.');
}

// Return [count, left, top, width, height] or [0] for an unchanged region.
function differences(a: Uint8Array, b: Uint8Array, top: number, bottom: number) {
  let count = 0, x0 = 160, y0 = 144, x1 = 0, y1 = 0;
  for (let y = top; y < bottom; y++) {
    for (let x = 0; x < 160; x++) {
      const i = 160 * y + x;
      if (a[i] === b[i]) continue;
      count++;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = y;
    }
  }
  return count ? [count, x0, y0, x1 - x0 + 1, y1 - y0 + 1] : [0];
}

async function checkGameBoy() {
  const neutral = await createMachine('gameboy', read);
  const right = await createMachine('gameboy', read);
  try {
    assert.equal(neutral.current().pins.frame, gameBoy.firstFrame, 'Level 1 startup frame');
    for (const game of [neutral, right]) game.apply({ type: 'reset', scene: 'level1' });
    right.apply({ type: 'key', source: 'ArrowRight', bit: 1, down: true });
    const start = neutral.current().ticks;
    const checkpoint = neutral.current().pixels!.slice();
    for (let i = 0; i <= gameBoy.lastOffset; i++) {
      const label = 'Game Boy frame ' + (gameBoy.firstFrame + i);
      const [a, b] = [neutral, right].map(game => i ? game.apply({ type: 'step' }) : game.current());
      for (const sample of [a, b]) {
        assert.equal(sample.pins.frame, gameBoy.firstFrame + i, label);
        assert.equal(sample.ticks - start, i ? 68_387 + (i - 1) * 70_224 : 0, label + ' / dots');
        assert.equal(sample.pixels?.length, 160 * 144, label + ' / LCD size');
      }
      if (i === 1) {
        assert.equal(differences(checkpoint, a.pixels, 0, 144)[0], 88, 'First frame without input');
        assert.equal(differences(checkpoint, b.pixels, 0, 144)[0], 426, 'First frame with Right held');
      }
      assert.deepEqual(differences(a.pixels, b.pixels, 0, 120),
        regionAt(gameBoy.upper, i).slice(1), label + ' / rows 0–119');
      assert.deepEqual(differences(a.pixels, b.pixels, 120, 144),
        regionAt(gameBoy.lower, i).slice(1), label + ' / rows 120–143');
    }
  } finally {
    neutral.close();
    right.close();
  }
  console.log('Game Boy recordings match all 31 frame pairs, timing and changed-pixel bounds.');
}

await checkCPU();
await checkGameBoy();
