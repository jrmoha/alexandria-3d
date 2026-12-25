import { useMemo } from 'react';
import type { Area } from '../shared/schema.ts';
import { COLORS } from './colors.ts';
import { flatGeometry, ribbon } from './geometry/flat.ts';

const LAYERS = [
  { kind: 'foot', y: 0.04 },
  { kind: 'minor', y: 0.08 },
  { kind: 'major', y: 0.1 },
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
  return layers.map(({ kind, y, geometry }) => (
    <mesh key={kind} geometry={geometry} position-y={y} receiveShadow>
      <meshLambertMaterial color={COLORS[kind]} />
    </mesh>
  ));
}
