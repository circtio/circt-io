// One pass from the least significant stage to the sign bit. The lamps,
// probe values and sum all come from these same eight full adders.
export function add8(a, b) {
  const stages = [];
  let total = 0,
    carry = 0;
  for (let bit = 0; bit < 8; bit++) {
    const left = (a >> bit) & 1,
      right = (b >> bit) & 1;
    const xor = left ^ right,
      generate = left & right,
      propagate = xor & carry;
    const sum = xor ^ carry,
      out = generate | propagate;
    stages.push({ a: left, b: right, c: carry, x: xor, g: generate, p: propagate, s: sum, co: out });
    total |= sum << bit;
    carry = out;
  }
  const overflow = stages[7].c ^ carry;
  stages[7].overflow = overflow;
  return { a, b, total, carry, overflow, stages };
}

// Use arithmetic and the sign rule in RippleCarryAdder as the independent
// reference. This also checks each intermediate wire against the input prefix.
export function testVector(a, b) {
  const { total, carry, overflow, stages } = add8(a, b);
  if (total !== ((a + b) & 255) || carry !== (a + b) >> 8 || overflow !== ((a ^ total) & ~(a ^ b)) >> 7)
    return false;
  return stages.every(({ s, co }, i) => {
    const mask = (2 << i) - 1;
    return ((a & mask) + (b & mask)) >> i === ((co << 1) | s);
  });
}

export const bits = [7, 6, 5, 4, 3, 2, 1, 0];
export const presets = [
  [42, 17, 'Addition'],
  [127, 1, 'Signed overflow'],
  [255, 1, 'Unsigned carry']
];
export const initial = [
  [0, 0],
  [13, 7],
  [255, 1],
  [3, 9],
  [31, 13],
  [128, 64],
  [127, 1],
  [85, 47]
].map(([a, b], i) => ({ ...add8(a, b), seq: i + 1 }));

const segments = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgecd', 'abc', 'abcdefg', 'abfgcd'];
const edges = {
  a: [9, 4],
  b: [56, 10, 1],
  c: [56, 69, 1],
  d: [9, 125],
  e: [4, 69, 1],
  f: [4, 10, 1],
  g: [9, 64.5]
};

export function sevenSegment(value) {
  const digits = [...String(value).padStart(3)].map((ch, i) => {
    const paths = Object.entries(edges).map(([name, [x, y, vertical]]) => {
      const lit = ch !== ' ' && segments[Number(ch)].includes(name);
      return `<path class="${lit ? 'on' : ''}" d="M0 0L5 -4.8H37L42 0L37 4.8H5Z"
        transform="translate(${x} ${y}) ${vertical ? 'rotate(90) scale(1.18 1)' : ''}"/>`;
    });
    return `<g transform="translate(${i * 83 + 6} 0) skewX(-3)">${paths.join('')}</g>`;
  });
  return `<svg viewBox="-2 -4 245 138" aria-hidden="true">${digits.join('')}</svg>`;
}
