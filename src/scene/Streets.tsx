import { useMemo } from 'react';
import type { Area } from '../shared/schema.ts';
import { COLORS } from './colors.ts';
import { groundMaterial } from './groundMaterial.ts';
import { flatGeometry, ribbon } from './geometry/flat.ts';

const LAYERS = [
  { kind: 'foot', y: 0.04, material: groundMaterial(COLORS.foot, 'paving') },
  { kind: 'minor', y: 0.08, material: groundMaterial(COLORS.minor, 'asphalt') },
  { kind: 'major', y: 0.1, material: groundMaterial(COLORS.major, 'asphalt') },
] as const;

export function Streets({ streets }: { streets: Area['streets'] }) {
  const layers = useMemo(
    () =>
      LAYERS.map((layer) => ({
        ...layer,
        geometry: flatGeometry(
          streets.filter((s) => s.kind === layer.kind).flatMap((s) => ribbon(s.line, s.width)),
        ),
      })),
    [streets],
  );
  return layers.map(({ kind, y, geometry, material }) => (
    <mesh key={kind} geometry={geometry} position-y={y} material={material} receiveShadow />
  ));
}
