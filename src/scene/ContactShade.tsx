import { useMemo } from 'react';
import { BufferGeometry, Float32BufferAttribute, ShaderMaterial } from 'three';
import { benches, benchFloor } from '../life/people.ts';
import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import type { Shade } from './kit/front.ts';
import { STRAND, strandBuilding } from './strandPlace.ts';
import { AMIR, amirBuilding } from './amirPlace.ts';
import { lampPosts } from './lampPosts.ts';
import { night } from './night.ts';
import { shadeCorners } from './shadeCorners.ts';
import { HAZE } from './skyLight.ts';
import { PLATFORM_TOP, platformBenches } from './station.ts';
import { HALL } from './terminal.ts';
import { wallsOf } from './walls.ts';

const OUT = 1.6;
/** Half of the shade's length and depth under a bench. */
const BENCH = { inner: [0.8, 0.26], outer: [1.3, 0.8], dark: 1.5 } as const;
/** How far that shade lies above what the bench stands on. */
const OVER = 0.025;
/** Lamps stand on the sidewalk. */
const LAMP = { out: 0.75, up: 0.19, dark: 1.9, sides: 8 } as const;
/** The haze from Lighting.tsx covers shade too. Without this it would stay black where the houses have faded. */
const material = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    attribute float dark;
    varying float vDark;
    varying float vAway;
    void main() {
      vDark = dark;
      vec4 seen = modelViewMatrix * vec4(position, 1.0);
      vAway = -seen.z;
      gl_Position = projectionMatrix * seen;
    }`,
  fragmentShader: /* glsl */ `
    varying float vDark;
    varying float vAway;
    void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, vDark * vDark * 0.3 * (1.0 - smoothstep(${HAZE.from.toFixed(1)}, ${HAZE.to.toFixed(1)}, vAway))); }`,
});

/** The same shade, a little stronger, and drawn just in front of the wall. */
const wallMaterial = material.clone();
wallMaterial.fragmentShader = material.fragmentShader.replace('0.3 *', '0.4 *');
// By day a balcony keeps the light of the sky off the wall. At night that light is weak, and the lamps shine from below.
wallMaterial.uniforms = { uNight: night };
wallMaterial.fragmentShader = wallMaterial.fragmentShader.replace('varying float vDark;', 'uniform float uNight;\n    varying float vDark;').replace('0.4 *', '0.4 * mix(1.0, 0.3, uNight) *');
wallMaterial.polygonOffset = true;
wallMaterial.polygonOffsetFactor = -1;

/** Soft shade on the ground where it meets a wall, under benches and around street lamps. Baked once, so it costs one draw call. */
export function ContactShade({ area }: { area: Area }) {
  const geometry = useMemo(() => {
    const position: number[] = [];
    const dark: number[] = [];
    for (const building of area.buildings.map((b) => (b.id === AMIR ? amirBuilding(b) : b.id === STRAND ? strandBuilding(b) : b))) {
      // The station's floor ends in the open, where you see its corners.
      if (building.id === HALL) for (const wedge of shadeCorners(wallsOf(building, []), OUT)) wedge.forEach(([x, z], i) => {
        position.push(x, 0.19, z);
        dark.push(i ? 0 : 1);
      });
      for (const { a, dir, normal, length } of wallsOf(building, [])) {
        const at = (along: number, out: number): Pt => [
          a[0] + dir[0] * along + normal[0] * out, a[1] + dir[1] * along + normal[1] * out,
        ];
        const [p, q, r, s] = [at(0, 0), at(length, 0), at(length, OUT), at(0, OUT)];
        const cross = dir[0] * normal[1] - dir[1] * normal[0];
        const quad: [Pt, number][] = [[p, 1], [q, 1], [r, 0], [p, 1], [r, 0], [s, 0]];
        for (const [[x, z], shade] of cross < 0 ? quad : quad.toReversed()) {
          position.push(x, 0.19, z);
          dark.push(shade);
        }
      }
    }
    // Under a bench it is darkest in the middle, and fades out just past its edges.
    for (const { at: [x, z], turn, up } of [...benches(area).map((b) => ({ ...b, up: benchFloor(area, b.at) + OVER })), ...platformBenches().map((b) => ({ ...b, up: PLATFORM_TOP + OVER }))]) {
      const corner = ([along, out]: readonly [number, number]): Pt => [x + Math.cos(turn) * along + Math.sin(turn) * out, z - Math.sin(turn) * along + Math.cos(turn) * out];
      const ring = (wide: number, deep: number) => ([[-wide, -deep], [-wide, deep], [wide, deep], [wide, -deep]] as const).map(corner);
      const [inner, outer] = [ring(BENCH.inner[0], BENCH.inner[1]), ring(BENCH.outer[0], BENCH.outer[1])];
      const put = (p: Pt, shade: number) => {
        position.push(p[0], up, p[1]);
        dark.push(shade);
      };
      for (const i of [0, 1, 2, 0, 2, 3]) put(inner[i]!, BENCH.dark);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        for (const [p, shade] of [[inner[i]!, BENCH.dark], [outer[i]!, 0], [outer[j]!, 0], [inner[i]!, BENCH.dark], [outer[j]!, 0], [inner[j]!, BENCH.dark]] as const) put(p, shade);
      }
    }
    // The same around the foot of every street lamp.
    for (const { at: [x, z] } of lampPosts(area)) {
      const rim = Array.from({ length: LAMP.sides + 1 }, (_, i): Pt => [x + Math.sin((i / LAMP.sides) * Math.PI * 2) * LAMP.out, z + Math.cos((i / LAMP.sides) * Math.PI * 2) * LAMP.out]);
      for (let i = 0; i < LAMP.sides; i++) {
        position.push(x, LAMP.up, z, rim[i]![0], LAMP.up, rim[i]![1], rim[i + 1]![0], LAMP.up, rim[i + 1]![1]);
        dark.push(LAMP.dark, 0, 0);
      }
    }
    return new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(position, 3))
      .setAttribute('dark', new Float32BufferAttribute(dark, 1));
  }, [area]);
  return <mesh geometry={geometry} material={material} />;
}

/** Soft shade on the walls under balconies and cornices, in one draw call. */
export function WallShade({ shades }: { shades: Shade[] }) {
  const geometry = useMemo(() => {
    const position: number[] = [];
    const dark: number[] = [];
    for (const { from: [ax, y, az], to: [bx, , bz], drop, dark: top } of shades) {
      const low = y - drop;
      position.push(ax, low, az, bx, y, bz, bx, low, bz, ax, low, az, ax, y, az, bx, y, bz);
      dark.push(0, top, 0, 0, top, top);
    }
    const flat = new BufferGeometry();
    flat.setAttribute('position', new Float32BufferAttribute(position, 3));
    flat.setAttribute('dark', new Float32BufferAttribute(dark, 1));
    return flat;
  }, [shades]);
  return <mesh geometry={geometry} material={wallMaterial} />;
}
