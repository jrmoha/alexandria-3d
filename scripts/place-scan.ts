import { readFileSync } from 'node:fs';
import { align, MAX_AVERAGE, oddOneOut, type Spot } from '../src/shared/align.ts';
import { scansSchema } from '../src/shared/scans.ts';

/** Works out where each scan goes from its point pairs, and says how far off every point is. */
const scans = scansSchema.parse(JSON.parse(readFileSync('data/scans.json', 'utf8')));
const wanted = process.argv[2];
const chosen = scans.filter((s) => !wanted || s.id === wanted);
if (!chosen.length) throw new Error(`data/scans.json has no scan "${wanted}". It has: ${scans.map((s) => s.id).join(', ')}`);

const show = (p: Spot) => `[${p.map((n) => n.toFixed(2)).join(', ')}]`;
for (const { id, pairs } of chosen) {
  const fit = align(pairs);
  console.log(`\n${id}: ${pairs.length} points`);
  console.log(`  position ${show(fit.position)}, rotation [${fit.rotation.map((n) => n.toFixed(4)).join(', ')}], scale ${fit.scale.toFixed(4)}`);
  pairs.forEach(({ map }, i) => console.log(`  point ${i + 1} at ${show(map)}: ${fit.errors[i]!.toFixed(3)} m off`));
  const good = fit.average <= MAX_AVERAGE;
  console.log(`  average ${fit.average.toFixed(3)} m: ${good ? 'good' : `too much, the limit is ${MAX_AVERAGE} m`}`);
  if (good) continue;
  process.exitCode = 1;
  if (fit.mirrored) {
    console.log('  The scan looks mirrored: left and right are swapped.');
    continue;
  }
  const odd = oddOneOut(pairs);
  console.log(odd === null ? '  With 4 points it is not possible to tell which one is wrong. Add a fifth.' : `  Check point ${odd + 1} first: without it, the others fit best.`);
}
