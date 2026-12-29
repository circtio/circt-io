// Verify these recorded measurements with bun site/test-recordings.ts.

// Pin transitions in two recordings of the CPU8 widget, after reset and
// after each runner_run_cycles(1). Each pair is [first clock, new value].
// PC, controller state, address and read/write enables match in both runs.
const pc = [[0, 0x20], [4, 0x22], [7, 0x23], [11, 0x25], [14, 0x26], [18, 0x27]];
const read = [[0, 0], [1, 1], [2, 0], [3, 1], [4, 0], [5, 1], [6, 0], [8, 1],
  [9, 0], [10, 1], [11, 0], [12, 1], [13, 0], [14, 1], [15, 0], [16, 1], [17, 0], [19, 1], [20, 0]];
const write = [[0, 0], [7, 1], [8, 0], [18, 1], [19, 0]];
const address = [32, 32, 32, 33, 34, 34, 34, 14, 35, 35, 36, 37, 37, 37, 14, 38, 38, 38, 15, 39, 39, 39];
const state = [0, 1, 2, 3, 6, 1, 2, 7, 1, 2, 3, 6, 1, 2, 5, 6, 1, 2, 7, 1, 2, 255];
const recordings = {
  5: {
    acc: [[0, 0], [5, 5], [12, 3], [16, 8]], zero: [[0, 0]],
    temp: [[0, 0], [8, 5]], result: [[0, 0], [19, 8]]
  },
  253: {
    acc: [[0, 0], [5, 253], [12, 3], [16, 0]], zero: [[0, 0], [16, 1]],
    temp: [[0, 0], [8, 253]], result: [[0, 0]]
  }
};

export const cpu8 = { pc, read, write, address, state, recordings };
export const valueAt = (transitions, tick) => transitions.findLast(([start]) => start <= tick)[1];

// Two fresh Verilator widget machines, restored to Level 1 (frame 801).
// Hold Right (key command mask 1) in one from the start. Step both,
// comparing pixels[x + 160*y] after each vertical blank. Each row records
// [first frame offset, count, left, top, width, height] for a changed region.
// The comparison needs neither a copy of the cartridge nor game artwork here.
const upper = [
  [0, 0], [7, 120, 20, 48, 9, 31], [8, 124, 20, 48, 9, 31],
  [11, 213, 20, 48, 11, 31], [12, 206, 20, 48, 11, 31],
  [16, 268, 18, 45, 28, 34], [17, 292, 20, 45, 26, 34],
  [18, 242, 20, 48, 16, 31], [20, 247, 20, 48, 16, 31],
  [22, 263, 20, 48, 20, 31], [24, 265, 20, 48, 20, 31],
  [27, 272, 20, 48, 23, 31], [28, 270, 20, 48, 23, 31]
];
const lower = [[0, 0], [1, 338, 9, 127, 101, 11]];
export const gameBoy = { firstFrame: 801, lastOffset: 30, upper, lower };
export const regionAt = (measurements, offset) => measurements.findLast(([first]) => first <= offset);
