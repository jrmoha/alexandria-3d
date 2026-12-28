/**
 * Saves the building outlines Google drew from satellite images, for our area only. See docs/decisions/008-open-buildings.md.
 * Source: Google Open Buildings V3, 2023, CC BY 4.0. Run with `npm run outlines`: it reads about 950 MB and takes several minutes.
 * A file name as argument reads saved rows (CSV, not compressed) instead.
 */
import { createReadStream, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import type { ReadableStream } from 'node:stream/web';
import { createGunzip } from 'node:zlib';
import { BOX } from '../src/shared/projection.ts';
import type { Outlines } from './open-buildings.ts';

const SOURCE = 'https://storage.googleapis.com/open-buildings-data/v3/polygons_s2_level_4_gzip/14f_buildings.csv.gz';

async function download(): Promise<Readable> {
  const answer = await fetch(SOURCE);
  if (!answer.ok || !answer.body) throw new Error(`The outline file answered ${answer.status}`);
  const packed = Readable.fromWeb(answer.body as ReadableStream);
  const rows = createGunzip();
  packed.on('error', (e: Error) => rows.destroy(e));
  return packed.pipe(rows);
}

const saved = process.argv[2];
const input = saved ? createReadStream(saved) : await download();
input.on('error', (e: Error) => { throw e; });

const outlines: Outlines['outlines'] = [];
let read = 0;
for await (const row of createInterface({ input, crlfDelay: Infinity })) {
  read++;
  const lat = Number.parseFloat(row);
  if (!(lat >= BOX.south && lat <= BOX.north)) continue;
  // Rows outside our area can hold shapes this doesn't read, so the place comes first.
  const lon = Number.parseFloat(row.slice(row.indexOf(',') + 1));
  if (!(lon >= BOX.west && lon <= BOX.east)) continue;
  const parts = /^[^,]+,[^,]+,[^,]+,([^,]+),"POLYGON\(\(([^)]+)\)\)",(\S+)$/.exec(row);
  if (!parts) throw new Error(`Can't read this row: ${row.slice(0, 200)}`);
  const ring = parts[2]!.split(',').map((p) => p.trim().split(' ').map((n) => Math.round(Number(n) * 1e7) / 1e7) as [number, number]);
  // The last point repeats the first one.
  outlines.push({ id: parts[3]!, confidence: Number(parts[1]), ring: ring.slice(0, -1) });
}
if (outlines.length < 1000) throw new Error(`Only ${outlines.length} outlines came back, so nothing was saved`);
outlines.sort((a, b) => (a.id < b.id ? -1 : 1));
writeFileSync('data/raw/outlines.json', `{"source":"Google Open Buildings V3, 2023, CC BY 4.0, ${SOURCE}","outlines":[\n${outlines.map((o) => JSON.stringify(o)).join(',\n')}\n]}\n`);
console.log(`saved ${outlines.length} outlines out of ${read - 1} rows`);
