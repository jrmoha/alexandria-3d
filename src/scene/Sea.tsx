import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import { Float32BufferAttribute, MeshLambertMaterial } from 'three';
import type { Area } from '../shared/schema.ts';
import { COLORS } from './colors.ts';
import { flatGeometry, triangulate } from './geometry/flat.ts';
import { extendSea, waveGrid } from './geometry/horizon.ts';
import { REACH } from './Ground.tsx';

const time = { value: 0 };

const waves = new MeshLambertMaterial({ color: COLORS.sea, flatShading: true });
waves.onBeforeCompile = (shader) => {
  shader.uniforms.uTime = time;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float calm;\nuniform float uTime;\nvarying float vCrest;')
    .replace(
      '#include <begin_vertex>',
      /* glsl */ `#include <begin_vertex>
// Never below zero, so the water can't sink under the land.
float wave = 1.0
  + 0.5 * sin(position.x * 0.21 + position.z * 0.13 + uTime * 0.9)
  + 0.3 * sin(position.z * 0.34 - position.x * 0.11 + uTime * 1.3)
  + 0.2 * sin(position.x * 0.47 - position.z * 0.29 - uTime * 1.7);
transformed.y += 0.28 * calm * wave;
vCrest = calm * (wave - 1.0);`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vCrest;')
    .replace(
      '#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 + 0.3 * vCrest;\ndiffuseColor.rgb += 0.25 * smoothstep(0.55, 0.9, vCrest);',
    );
};

/** Moving waves near the city, and a flat sheet underneath that reaches the horizon. */
export function Sea({ area }: { area: Area }) {
  const { sheet, near } = useMemo(() => {
    const grids = area.sea.map((ring) => waveGrid(ring, area.bounds));
    const geometry = flatGeometry(grids.flatMap((g) => g.points));
    geometry.setAttribute('calm', new Float32BufferAttribute(grids.flatMap((g) => g.calm), 1));
    return {
      near: geometry,
      sheet: flatGeometry(
        area.sea.flatMap((ring) => triangulate({ outer: extendSea(ring, area.bounds, REACH), holes: [] })),
      ),
    };
  }, [area]);
  useFrame((_, delta) => {
    time.value += Math.min(delta, 0.1);
  });
  return (
    <>
      <mesh geometry={sheet} position-y={0.02}>
        <meshLambertMaterial color={COLORS.sea} />
      </mesh>
      <mesh geometry={near} position-y={0.03} material={waves} />
    </>
  );
}
