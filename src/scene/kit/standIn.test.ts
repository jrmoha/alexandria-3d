import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { oldParts, standIn } from './standIn.ts';
import type { PieceKind } from './street.ts';

type Gltf = { meshes: { name: string; primitives: { attributes: { POSITION: number } }[] }[]; accessors: { min: number[]; max: number[] }[] };
const real = readdirSync('public/kit').flatMap((file) => {
  const data = readFileSync(`public/kit/${file}`);
  const { meshes, accessors } = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8')) as Gltf;
  return meshes.filter((m) => m.name.endsWith('/detailed')).map((m) => ({ kind: m.name.replace('/detailed', ''), ...accessors[m.primitives[0]!.attributes.POSITION]! }));
});
/** Shapes that the map doesn't use. */
const UNUSED = ['shopfront/closed', 'shopfront/open', 'shopfront/wide-closed', 'shopfront/wide-open'];

test.each(real.filter((r) => !UNUSED.includes(r.kind)))('the boxes for $kind fill the same space', ({ kind, min, max }) => {
  const boxes = standIn({ kind: kind as PieceKind, at: [0, 0, 0], scale: [1, 1, 1], turn: 0, color: 0x808080 });
  for (const k of [0, 1, 2]) {
    expect(Math.abs(Math.min(...boxes.map((b) => b.at[k]! - b.size[k]! / 2)) - min[k]!), `start of ${'xyz'[k]}`).toBeLessThan(0.4);
    expect(Math.abs(Math.max(...boxes.map((b) => b.at[k]! + b.size[k]! / 2)) - max[k]!), `end of ${'xyz'[k]}`).toBeLessThan(0.4);
  }
});

test('older railings and shutters stay inside the space of the real piece', () => {
  for (const { kind, min, max } of real.filter((r) => /balcony|shutters/.test(r.kind))) {
    for (const { at } of oldParts({ kind: kind as PieceKind, at: [0, 0, 0], scale: [1, 1, 1], turn: 0, color: 0 })) {
      for (const k of [0, 1, 2]) {
        expect(at[k], `${kind} ${'xyz'[k]}`).toBeGreaterThan(min[k]! - 0.1);
        expect(at[k], `${kind} ${'xyz'[k]}`).toBeLessThan(max[k]! + 0.1);
      }
    }
  }
});

test('the boxes turn with their piece', () => {
  // Turned a quarter, what stood out along z stands out along x.
  const [slab] = standIn({ kind: 'iron-balcony/single', at: [10, 5, 20], scale: [1, 1, 1], turn: Math.PI / 2, color: 0x808080 });
  expect(slab!.at[0]).toBeCloseTo(10.5);
  expect(slab!.at[2]).toBeCloseTo(20);
});
