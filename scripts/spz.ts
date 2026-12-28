import { gzipSync } from 'node:zlib';

export type Splat = { at: [number, number, number]; size: number; color: [r: number, g: number, b: number]; alpha: number };

const FRACTION_BITS = 12;
/** How strongly the format's color numbers change the color. */
const COLOR_SCALE = 0.15;
const SH_C0 = 0.28209479177387814;
const byte = (n: number) => Math.min(255, Math.max(0, Math.round(n)));

/** Round splats as an .spz file, version 2: https://github.com/nianticlabs/spz. Colors and alpha go from 0 to 1. */
export function writeSpz(splats: readonly Splat[]): Uint8Array {
  const header = Buffer.alloc(16);
  header.write('NGSP', 0, 'latin1');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(splats.length, 8);
  header.writeUInt8(FRACTION_BITS, 13);
  const at = Buffer.alloc(splats.length * 9);
  splats.forEach((s, i) => s.at.forEach((n, k) => at.writeIntLE(Math.round(n * 2 ** FRACTION_BITS), i * 9 + k * 3, 3)));
  const alpha = Buffer.from(splats.map((s) => byte(s.alpha * 255)));
  const color = Buffer.from(splats.flatMap((s) => s.color.map((c) => byte((((c - 0.5) / SH_C0) * COLOR_SCALE + 0.5) * 255))));
  const size = Buffer.from(splats.flatMap((s) => Array.from({ length: 3 }, () => byte((Math.log(s.size) + 10) * 16))));
  // No rotation: x, y and z are 0, and the reader works out w.
  const turn = Buffer.alloc(splats.length * 3, 128);
  // Level 9 and no time stamp, so the file is the same on every run.
  return gzipSync(Buffer.concat([header, at, alpha, color, size, turn]), { level: 9 });
}
