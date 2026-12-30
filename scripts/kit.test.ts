import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const FOLDER = new URL('../public/kit/', import.meta.url);
const files = readdirSync(FOLDER).filter((f) => f.endsWith('.glb'));

type Gltf = {
  meshes: { name: string; primitives: { attributes: Record<string, number>; indices: number }[] }[];
  accessors: { count: number }[];
};
/** The description at the start of a .glb file. */
function describe(file: string): Gltf {
  const data = readFileSync(new URL(file, FOLDER));
  return JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8')) as Gltf;
}

test('the kit has ten parts, together under 3 MB', () => {
  expect(files).toHaveLength(10);
  expect(files.reduce((sum, f) => sum + readFileSync(new URL(f, FOLDER)).length, 0)).toBeLessThan(3_000_000);
});

test.each(files)('%s: every kind has a detailed version and a lighter simple one', (file) => {
  const { meshes, accessors } = describe(file);
  const triangles = new Map<string, number>();
  for (const { name, primitives } of meshes) {
    // One piece per version, so that the map draws it in one call.
    expect(primitives).toHaveLength(1);
    expect(Object.keys(primitives[0]!.attributes).toSorted()).toEqual(['COLOR_0', 'NORMAL', 'POSITION', '_KIND']);
    triangles.set(name, accessors[primitives[0]!.indices]!.count / 3);
  }
  const kinds = new Set([...triangles.keys()].map((n) => n.slice(0, n.lastIndexOf('/'))));
  expect(triangles.size).toBe(kinds.size * 2);
  for (const kind of kinds) expect(triangles.get(`${kind}/simple`)).toBeLessThan(triangles.get(`${kind}/detailed`)!);
});
