import { mkdirSync, writeFileSync } from 'node:fs';
import { type Splat, writeSpz } from './spz.ts';

/**
 * A made-up board to test the scan viewer with: red and white squares, 6 x 4 m, standing 3 m in front
 * of Le Metropole's wall. It is written straight in map meters. The green square is its lower left
 * corner seen from the street, and the blue one its upper right.
 */
const [WIDE, HIGH, STEP] = [6, 4, 0.1];
// Seen from the street, left to right along the wall.
const LEFT = { x: 67.9, z: -59.7 };
const ALONG = { x: -Math.SQRT1_2, z: -Math.SQRT1_2 };

const splats: Splat[] = [];
for (let i = 0; i < WIDE / STEP; i++) {
  for (let j = 0; j < HIGH / STEP; j++) {
    const [along, up] = [(i + 0.5) * STEP, (j + 0.5) * STEP];
    const color: Splat['color'] = along < 1 && up < 1 ? [0.1, 0.7, 0.2] : along > WIDE - 1 && up > HIGH - 1 ? [0.1, 0.3, 0.9]
      : (Math.floor(along) + Math.floor(up)) % 2 ? [0.85, 0.12, 0.1] : [0.95, 0.95, 0.92];
    splats.push({ at: [LEFT.x + ALONG.x * along, 0.2 + up, LEFT.z + ALONG.z * along], size: 0.05, color, alpha: 0.98 });
  }
}
mkdirSync('public/scans', { recursive: true });
const file = writeSpz(splats);
writeFileSync('public/scans/test.spz', file);
console.log(`public/scans/test.spz: ${splats.length} splats, ${Math.round(file.length / 1024)} kB`);
