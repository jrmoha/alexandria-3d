import { useMemo } from 'react';
import type { Area } from '../shared/schema.ts';
import { COLORS } from './colors.ts';
import { groundMaterial } from './groundMaterial.ts';
import { faceUp, flatGeometry, joint, ribbon } from './geometry/flat.ts';
import { sidewalks } from './sidewalks.ts';

const LAYERS = [
  { kind: 'foot', y: 0.04, material: groundMaterial(COLORS.foot, 'paving') },
  { kind: 'minor', y: 0.08, material: groundMaterial(COLORS.minor, 'asphalt') },
  { kind: 'major', y: 0.1, material: groundMaterial(COLORS.major, 'asphalt') },
] as const;

export function Streets({ area }: { area: Area }) {
  const { streets } = area;
  const layers = useMemo(
    () => {
      // How many roads pass each point. Where a road ends on another one, a round joint closes the gap.
      const passing = new Map<string, number>();
      for (const s of streets) if (s.kind !== 'foot') for (const p of s.line) passing.set(p.join(), (passing.get(p.join()) ?? 0) + 1);
      const joints = ({ kind, line, width }: Area['streets'][number]) =>
        kind === 'foot' ? [] : [line[0]!, line.at(-1)!].filter((p) => passing.get(p.join())! > 1).flatMap((p) => joint(p, width));
      const { corners, paths } = sidewalks(area);
      const beside = paths.flatMap(([a, b, c, d]) => [...faceUp(a!, b!, c!), ...faceUp(a!, c!, d!)]);
      const round = (kind: string) => corners.filter((c) => c.kind === kind).flatMap(({ ring }) => ring.slice(2).flatMap((b, i) => faceUp(ring[0]!, ring[i + 1]!, b)));
      return LAYERS.map((layer) => ({
        ...layer,
        geometry: flatGeometry([...streets.filter((s) => s.kind === layer.kind).flatMap((s) => [...ribbon(s.line, s.width), ...joints(s)]), ...round(layer.kind), ...(layer.kind === 'foot' ? beside : [])]),
      }));
    },
    [area, streets],
  );
  return layers.map(({ kind, y, geometry, material }) => (
    <mesh key={kind} geometry={geometry} position-y={y} material={material} receiveShadow />
  ));
}
