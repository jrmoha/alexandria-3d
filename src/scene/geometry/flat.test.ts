import { expect, test } from 'vitest';
import { inRing, type Pt, ringArea } from '../../shared/geometry.ts';
import { flatGeometry, ribbon, triangulate } from './flat.ts';
import { extendSea, waveGrid } from './horizon.ts';

const square: Pt[] = [[0, 0], [10, 0], [10, 10], [0, 10]];
const hole: Pt[] = [[4, 4], [6, 4], [6, 6], [4, 6]];

function areas(triangles: Pt[]) {
  const list: number[] = [];
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = triangles.slice(i, i + 3) as [Pt, Pt, Pt];
    // Positive when the triangle faces up (+y) in three.js.
    list.push(((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1])) / 2);
  }
  return list;
}

test.each([['as given', square], ['reversed', square.toReversed()]])('polygon with a hole faces up, %s', (_, outer) => {
  const list = areas(triangulate({ outer, holes: [hole] }));
  expect(Math.min(...list)).toBeGreaterThan(0);
  expect(list.reduce((a, b) => a + b)).toBeCloseTo(96);
});

test('ribbon has the right area and faces up', () => {
  expect(areas(ribbon([[0, 0], [10, 0]], 4)).reduce((a, b) => a + b)).toBeCloseTo(40);
  expect(Math.min(...areas(ribbon([[0, 0], [10, 0], [10, 10], [3, 2]], 4)))).toBeGreaterThan(0);
});

test('flatGeometry makes one vertex per point', () => {
  expect(flatGeometry(triangulate({ outer: square, holes: [] })).getAttribute('position').count).toBe(6);
});

test('extended sea is the same inside the area and larger outside', () => {
  const b = { minX: 0, maxX: 100, minZ: 0, maxZ: 100 };
  const sea: Pt[] = [[60, 0], [40, 30], [0, 50], [0, 0]];
  const big = extendSea(sea, b, 500);
  expect(ringArea(big)).toBeGreaterThan(100_000);
  for (let x = 2.5; x < 100; x += 5) for (let z = 2.5; z < 100; z += 5) {
    expect(inRing([x, z], big)).toBe(inRing([x, z], sea));
  }
});

test('waves cover the sea and are flat along the shore', () => {
  const b = { minX: 0, maxX: 100, minZ: 0, maxZ: 100 };
  const sea: Pt[] = [[100, 40], [50, 30], [0, 50], [0, 0], [100, 0]];
  const { points, calm } = waveGrid(sea, b);
  expect(areas(points).reduce((x, y) => x + y)).toBeCloseTo(ringArea(extendSea(sea, b, 220)), 0);
  const shore = points.flatMap(([x, z], i) => (Math.abs(x - 50) < 0.01 && Math.abs(z - 30) < 0.01 ? [calm[i]!] : []));
  expect(shore.length).toBeGreaterThan(0);
  expect(Math.max(...shore)).toBeLessThan(1e-6);
  expect(Math.max(...calm)).toBe(1);
});
