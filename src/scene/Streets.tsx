import { useMemo } from 'react';
import type { Area } from '../shared/schema.ts';
import { COLORS } from './colors.ts';
import { groundMaterial } from './groundMaterial.ts';
import { flatGeometry, joint, ribbon } from './geometry/flat.ts';

const LAYERS = [
  { kind: 'foot', y: 0.04, material: groundMaterial(COLORS.foot, 'paving') },
  { kind: 'minor', y: 0.08, material: groundMaterial(COLORS.minor, 'asphalt') },
  { kind: 'major', y: 0.1, material: groundMaterial(COLORS.major, 'asphalt') },
] as const;

export function Streets({ streets }: { streets: Area['streets'] }) {
  const layers = useMemo(
    () => {
      // How many roads pass each point. Where a road ends on another one, a round joint closes the gap.
      const passing = new Map<string, number>();
      for (const s of streets) if (s.kind !== 'foot') for (const p of s.line) passing.set(p.join(), (passing.get(p.join()) ?? 0) + 1);
      const joints = ({ kind, line, width }: Area['streets'][number]) =>
        kind === 'foot' ? [] : [line[0]!, line.at(-1)!].filter((p) => passing.get(p.join())! > 1).flatMap((p) => joint(p, width));
      return LAYERS.map((layer) => ({
        ...layer,
        geometry: flatGeometry(streets.filter((s) => s.kind === layer.kind).flatMap((s) => [...ribbon(s.line, s.width), ...joints(s)])),
      }));
    },
    [streets],
  );
  return layers.map(({ kind, y, geometry, material }) => (
    <mesh key={kind} geometry={geometry} position-y={y} material={material} receiveShadow />
  ));
}
