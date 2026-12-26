/**
 * Saves the building heights Google measured from satellite images for our area only.
 * Source: Google Open Buildings 2.5D Temporal, 2023, CC BY 4.0. Run once with `npm run heights`.
 */
import { writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { BOUNDS, unproject } from '../src/shared/projection.ts';

const URL =
  'https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/14f5c_2023_06_30/tile_SWqcaqsxgAQ.tif';
/** Top left corner in UTM zone 35 north, pixel size in meters. From the dataset's manifest. */
const CORNER = { east: 765_564, north: 3_466_276 };
const PIXEL = 0.5;
const SIZE = 25_000;
const TILE = 512;
const ACROSS = Math.ceil(SIZE / TILE);
const HEIGHT_BAND = 1;
const PRESENCE_BAND = 2;
const STEP = 4;

async function bytes(from: number, length: number): Promise<Buffer> {
  const ask = () => fetch(URL, { headers: { Range: `bytes=${from}-${from + length - 1}` } });
  // The server sometimes doesn't answer in time.
  const response = await ask().catch(ask).catch(ask);
  if (response.status !== 206) throw new Error(`The height file answered ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

/** Latitude and longitude to UTM zone 35 north. */
function utm([lon, lat]: [number, number]) {
  const [a, e2, k] = [6_378_137, 0.00669437999014, 0.9996];
  const p = (lat * Math.PI) / 180;
  const ep = e2 / (1 - e2);
  const n = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2);
  const t = Math.tan(p) ** 2;
  const c = ep * Math.cos(p) ** 2;
  const d = ((lon - 27) * Math.PI * Math.cos(p)) / 180;
  const m = a * ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * p
    - ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * p)
    + ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * p) - ((35 * e2 ** 3) / 3072) * Math.sin(6 * p));
  return {
    east: 500_000 + k * n * (d + ((1 - t + c) * d ** 3) / 6 + ((5 - 18 * t + t * t + 72 * c - 58 * ep) * d ** 5) / 120),
    north: k * (m + n * Math.tan(p) * (d ** 2 / 2 + ((5 - t + 9 * c + 4 * c * c) * d ** 4) / 24)),
  };
}

const header = await bytes(0, 512);
const entry = (tag: number) => {
  for (let i = 0; i < header.readUInt16LE(8); i++) {
    const at = 10 + i * 12;
    if (header.readUInt16LE(at) === tag) return header.readUInt32LE(at + 8);
  }
  throw new Error(`The height file has no tag ${tag}`);
};
const tables = { offsets: entry(324), counts: entry(325) };

const loaded = new Map<number, Promise<Float32Array>>();
/** One 512 px square of one band. Each row is stored as differences, split into the four bytes of its numbers. */
async function load(index: number): Promise<Float32Array> {
  const [offset, count] = await Promise.all([bytes(tables.offsets + index * 4, 4), bytes(tables.counts + index * 4, 4)]);
  const raw = inflateSync(await bytes(offset.readUInt32LE(), count.readUInt32LE()));
  const out = new Float32Array(TILE * TILE);
  const row = Buffer.alloc(TILE * 4);
  const cell = Buffer.alloc(4);
  for (let y = 0; y < TILE; y++) {
    let sum = 0;
    for (let i = 0; i < row.length; i++) row[i] = sum = (sum + raw[y * TILE * 4 + i]!) & 255;
    for (let x = 0; x < TILE; x++) {
      for (let b = 0; b < 4; b++) cell[b] = row[b * TILE + x]!;
      out[y * TILE + x] = cell.readFloatBE();
    }
  }
  return out;
}
async function sample(band: number, x: number, z: number): Promise<number> {
  const { east, north } = utm(unproject([x, z]));
  const [px, py] = [Math.floor((east - CORNER.east) / PIXEL), Math.floor((CORNER.north - north) / PIXEL)];
  const index = band * ACROSS * ACROSS + Math.floor(py / TILE) * ACROSS + Math.floor(px / TILE);
  if (!loaded.has(index)) loaded.set(index, load(index));
  return (await loaded.get(index)!)[(py % TILE) * TILE + (px % TILE)]!;
}

const cols = Math.ceil((BOUNDS.maxX - BOUNDS.minX) / STEP);
const rows = Math.ceil((BOUNDS.maxZ - BOUNDS.minZ) / STEP);
const spots = Array.from({ length: rows * cols }, (_, i): [number, number] => [
  BOUNDS.minX + ((i % cols) + 0.5) * STEP, BOUNDS.minZ + (Math.floor(i / cols) + 0.5) * STEP,
]);
const cells = await Promise.all(spots.map(async ([x, z]) => {
  const [height, presence] = await Promise.all([sample(HEIGHT_BAND, x, z), sample(PRESENCE_BAND, x, z)]);
  return { height, presence };
}));

writeFileSync('data/raw/heights.json', `${JSON.stringify({
  source: 'Google Open Buildings 2.5D Temporal, 2023, CC BY 4.0',
  step: STEP,
  cols,
  rows,
  /** Decimeters, row by row from the northwest. 0 where no building was seen. */
  decimeters: cells.map((c) => (c.presence > 0.3 && c.height > 0 ? Math.round(c.height * 10) : 0)),
})}\n`);
const seen = cells.filter((c) => c.presence > 0.3).map((c) => c.height).toSorted((a, b) => a - b);
console.log(`cells: ${cells.length}, with a building: ${seen.length}, tiles read: ${loaded.size}`);
console.log(`height in meters: median ${seen[seen.length >> 1]?.toFixed(1)}, highest ${seen.at(-1)?.toFixed(1)}`);
