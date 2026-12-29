import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { FeatureCollection } from 'geojson';
import type { Pt } from '../src/shared/geometry.ts';
import { facadesSchema } from '../src/shared/facades.ts';
import { buildArea, overridesSchema } from './area.ts';
import { outlinesSchema } from './open-buildings.ts';
import { overtureSchema } from './overture.ts';
import { heightMapSchema } from './satellite.ts';
import { tramTracks } from '../src/shared/tram.ts';

const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const { facades } = facadesSchema.parse(read('data/facades.json'));
const isFiller = (b: { id: string }) => b.id.startsWith('gen/');
const area = buildArea(
  read('data/raw/raml.geojson') as FeatureCollection,
  overridesSchema.parse(read('data/overrides.json')),
  heightMapSchema.parse(read('data/raw/heights.json')),
  { outlines: outlinesSchema.parse(read('data/raw/outlines.json')), pinned: new Set(Object.keys(facades).filter((id) => isFiller({ id }))), shops: overtureSchema.parse(read('data/raw/overture.json')) },
);

mkdirSync('public/data', { recursive: true });
writeFileSync('public/data/raml.json', `${JSON.stringify(area)}\n`);

const lost = Object.keys(facades).filter((id) => !area.buildings.some((b) => b.id === id));
if (lost.length) throw new Error(`data/facades.json describes buildings that are not on the map: ${lost.join(', ')}`);
writeFileSync('public/data/facades.json', `${JSON.stringify({ facades })}\n`);

const traced = area.buildings.filter((b) => b.id.startsWith('gob/'));
const real = area.buildings.filter((b) => !isFiller(b) && !traced.includes(b));
const filler = area.buildings.filter(isFiller);
console.log(`buildings: ${real.length} from OSM, ${traced.length} from Google, ${filler.length} generated`);
const sources = area.buildings.map((b) => b.heightSource);
console.log(`heights: ${[...new Set(sources)].map((s) => `${sources.filter((x) => x === s).length} ${s}`).join(', ')}`);
console.log(`streets: ${area.streets.length}, greens: ${area.greens.length}, squares: ${area.squares.length}`);
console.log(`sea: ${area.sea.length}, tram points: ${area.tram?.line.length ?? 0}, trees: ${area.trees.length}, places: ${area.places.length} (${area.places.filter((p) => p.id.startsWith('ovt/')).length} from Overture)`);
console.log(`spawn: ${area.spawn.at.join(', ')}, heading ${area.spawn.headingDeg}°`);

const { minX, maxX, minZ, maxZ } = area.bounds;
const d = (ps: Pt[], close = true) => `M${ps.map((p) => p.join(' ')).join('L')}${close ? 'Z' : ''}`;
const fill = (rings: Pt[][], color: string) => `<path d="${rings.map((r) => d(r)).join('')}" fill="${color}"/>`;
mkdirSync('docs/audit', { recursive: true });
writeFileSync(
  'docs/audit/built-map.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="1000" viewBox="${minX} ${minZ} ${maxX - minX} ${maxZ - minZ}" style="background:#f4ead5">
${fill(area.sea, '#8cc4e0')}
${fill(area.squares.map((s) => s.outer), '#e6d3a8')}
${area.streets.map((s) => `<path d="${d(s.line, false)}" fill="none" stroke="#fff" stroke-width="${s.width}"/>`).join('')}
${fill(area.greens.map((g) => g.outer), '#a9c98b')}
${fill(real.map((b) => b.outer), '#b5654a')}
${fill(traced.map((b) => b.outer), '#c98a5e')}
${fill(filler.map((b) => b.outer), '#e3a56f')}
${tramTracks(area).map((t) => `<path d="${d(t, false)}" fill="none" stroke="#222" stroke-width="1.5"/>`).join('')}
${area.trees.map(([x, z]) => `<circle cx="${x}" cy="${z}" r="1.6" fill="#3f7d3a"/>`).join('')}
<circle cx="${area.spawn.at[0]}" cy="${area.spawn.at[1]}" r="3" fill="#d0021b"/>
</svg>
`,
);
