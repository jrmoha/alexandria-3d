import { useMemo } from 'react';
import { type BufferGeometry, CylinderGeometry, Float32BufferAttribute, SphereGeometry, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash, pick } from '../shared/hash.ts';
import type { Area } from '../shared/schema.ts';
import { amirLight, amirModel } from './amir.ts';
import { AMIR, amirFront } from './amirPlace.ts';
import { chamberColumn, chamberColumns } from './chamber.ts';
import { painted, paintedBox as box } from './geometry/painted.ts';
import { NOISE, WORN_PAINT } from './glsl.ts';
import { grimy } from './grime.ts';
import { FOUNTAINS, TAPS } from './osmObjects.ts';
import { lampCaster, type Post } from './lampPosts.ts';
import { night } from './night.ts';
import { kioskLight } from './shops/lit.ts';
import { REAL_SHOPS } from './shops/real.ts';
import { FOUNTAIN_RADIUS, type Placed, type StreetPlaces } from './streetPlaces.ts';
import { change, surfaceOf } from './materials.ts';
import { metropoleModel } from './metropole.ts';
import { strandModel } from './strand.ts';
import { mast, mastLights } from './trafficLights.ts';
import { MASTS } from './trianonPlace.ts';

// Everything is modeled around x = z = 0, standing on y = 0, with its front toward +z.
const SIDES = [-1, 1];
const drum = (r0: number, r1: number, low: number, high: number, hex: string, x = 0, z = 0, sides = 12) =>
  painted(new CylinderGeometry(r1, r0, high - low, sides).translate(x, (low + high) / 2, z), hex);

/** Marks painted parts that weather. `wear` holds meters along the part, moved so that no two things are worn alike, and meters up. */
function aged(key: string, parts: BufferGeometry[]): BufferGeometry[] {
  const from = 5 + (hash(`${key}/wear`) % 500);
  return parts.map((g) => {
    const at = g.getAttribute('position');
    return g.setAttribute('wear', new Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => [from + at.getX(i) + at.getZ(i), at.getY(i)]).flat(), 2));
  });
}

const GOODS = ['#c8372d', '#e0a93a', '#2f6db0', '#4f8a3a', '#efe9da', '#8a4a9a', '#d9692f'];
const KIOSKS = ['#1f5f8f', '#2f6b48', '#a32a26', '#d9a52f'];
const ADS: [string, string, string][] = [
  ['#1f5fa8', '#f4f4ef', '#e0b93a'], ['#b3262b', '#f4e9d0', '#1d1d1f'], ['#2f7a55', '#f2f0e4', '#e58a2c'], ['#e9e4d6', '#27496d', '#b3262b'],
  ['#e0a42a', '#23252a', '#f6f2e6'],
];

/** A newspaper and snack kiosk with an open counter. */
function kiosk({ key }: Placed): BufferGeometry[] {
  const color = KIOSKS[pick(key, 'color', 0, KIOSKS.length - 1)]!;
  const good = (i: number) => GOODS[hash(`${key}/${i}`) % GOODS.length]!;
  return [
    ...aged(key, [
      box(2.1, 0.12, 2.1, 0, 0.06, 0, '#8d877b'), box(2, 0.95, 2, 0, 0.55, 0, color), box(2, 2.3, 0.08, 0, 1.25, -0.96, color),
      ...SIDES.map((s) => box(0.08, 2.3, 2, s * 0.96, 1.25, 0, color)),
      box(2.3, 0.14, 2.3, 0, 2.45, 0, color), box(2.1, 0.06, 0.5, 0, 1.05, 1.02, '#cfc7b6'), box(2.2, 0.04, 0.95, 0, 2.2, 1.45, '#efe6d2', 0.35),
    ]),
    box(1.84, 1.2, 0.06, 0, 1.65, -0.88, '#e4dcc8'), box(2.04, 0.3, 0.06, 0, 2.22, 1.02, '#f0ead9'),
    // The lamp under the roof.
    box(1.1, 0.05, 0.16, 0, 2.33, 0.2, '#ffffff'),
    ...[1.2, 1.55, 1.9].flatMap((y, row) => [
      box(1.8, 0.03, 0.26, 0, y, -0.72, '#a99f8a'),
      ...Array.from({ length: 9 }, (_, i) => box(0.14, 0.22, 0.14, (i - 4) * 0.19, y + 0.13, -0.72, good(row * 9 + i))),
    ]),
    // Papers and boxes on the counter and hanging at the sides.
    ...Array.from({ length: 6 }, (_, i) => box(0.28, 0.06 + (i % 3) * 0.03, 0.32, (i - 2.5) * 0.33, 1.11, 1.05, good(30 + i))),
    ...SIDES.flatMap((s) => [0, 1, 2, 3].map((i) => box(0.03, 0.34, 0.26, s * 1.02, 1.95 - Math.floor(i / 2) * 0.42, (i % 2) * 0.4 - 0.2, good(40 + i)))),
  ];
}

/** An ad board on a post, with plain blocks of color instead of brands. */
function ad({ key }: Placed): BufferGeometry[] {
  const [back, block, line] = ADS[pick(key, 'ad', 0, ADS.length - 1)]!;
  return [
    ...aged(key, [
      drum(0.07, 0.07, 0, 2.2, '#8d979b', 0, 0, 8), drum(0.16, 0.12, 0, 0.3, '#6f787c', 0, 0, 8), box(1.12, 1.72, 0.16, 0, 3, 0, '#c9cdce'),
      ...SIDES.map((s) => box(1, 1.6, 0.02, 0, 3, s * 0.085, back)),
    ]),
    ...SIDES.flatMap((s) => [
      box(0.66, 0.62, 0.02, 0, 3.24, s * 0.095, block),
      ...[2.66, 2.52].map((y, i) => box(0.78 - i * 0.24, 0.07, 0.02, 0, y, s * 0.095, line)),
    ]),
  ];
}

const chair = (x: number, z: number, turn: number) => {
  const seat = [
    box(0.42, 0.05, 0.42, 0, 0.45, 0, '#7a4d2c'), box(0.42, 0.45, 0.04, 0, 0.72, -0.2, '#7a4d2c'),
    ...SIDES.flatMap((a) => SIDES.map((b) => box(0.04, 0.45, 0.04, a * 0.18, 0.225, b * 0.18, '#4a2f1c'))),
  ];
  return seat.map((g) => g.rotateY(turn).translate(x, 0, z));
};
const table = (): BufferGeometry[] => [
  drum(0.36, 0.36, 0.71, 0.75, '#e3ddcf'), drum(0.03, 0.03, 0.05, 0.72, '#33363a', 0, 0, 6), drum(0.22, 0.18, 0, 0.06, '#33363a'),
  ...chair(-0.66, 0, Math.PI / 2), ...chair(0.66, 0, -Math.PI / 2),
];
/** Yellow, or brown clay where a photo shows that. */
const potColors = (key: string) => (REAL_SHOPS.get(key.slice(0, key.lastIndexOf('/')))?.cloth ? ['#7d5140', '#8a5b48'] as const : ['#d9b32a', '#e0bb34'] as const);
const pot = ({ key }: Placed): BufferGeometry[] => [
  drum(0.17, 0.13, 0, 0.14, potColors(key)[0]), drum(0.13, 0.3, 0.14, 0.55, potColors(key)[1]), drum(0.33, 0.33, 0.55, 0.62, potColors(key)[1]),
  ...[[0, 0.86, 0, 0.3], [0.14, 0.74, 0.08, 0.2], [-0.13, 0.76, -0.07, 0.21]].map(([x = 0, y = 0, z = 0, r = 0], i) =>
    painted(new SphereGeometry(r, 7, 5).translate(x, y + pick(key, `leaf${i}`, 0, 8) / 100, z), i ? '#4f7f3a' : '#3f6f33')),
];
/** Metal, on a post, as OSM says. */
const bin = ({ key }: Placed): BufferGeometry[] => aged(key, [
  drum(0.04, 0.04, 0, 1.15, '#6f787c', 0, -0.2, 6), drum(0.17, 0.21, 0.42, 1, '#55786a'), drum(0.22, 0.22, 0.98, 1.02, '#3d574c'),
]);
const tap = (): BufferGeometry[] => [
  box(0.7, 1.15, 0.34, 0, 0.575, 0, '#b9c6c9'), box(0.62, 0.4, 0.04, 0, 0.85, 0.18, '#3c6f8f'), box(0.05, 0.05, 0.2, 0, 0.72, 0.26, '#d9dcdc'),
  box(0.7, 0.06, 0.4, 0, 0.42, 0.32, '#9fadb0'),
];
const fountain = (): BufferGeometry[] => [
  drum(FOUNTAIN_RADIUS, FOUNTAIN_RADIUS, 0, 0.5, '#cfc4ad', 0, 0, 24),
  painted(new TorusGeometry(FOUNTAIN_RADIUS - 0.12, 0.14, 6, 24).rotateX(Math.PI / 2).translate(0, 0.52, 0), '#e2d8c2'),
  drum(FOUNTAIN_RADIUS - 0.25, FOUNTAIN_RADIUS - 0.25, 0.5, 0.53, '#4f93a3', 0, 0, 24),
  drum(0.34, 0.24, 0.5, 1.15, '#d8cdb6'), drum(0.24, 0.85, 1.15, 1.35, '#e2d8c2', 0, 0, 18), drum(0.76, 0.76, 1.35, 1.37, '#5fa3b3', 0, 0, 18),
  drum(0.12, 0.08, 1.35, 1.75, '#d8cdb6'),
  // Water falling from the upper bowl.
  ...Array.from({ length: 10 }, (_, i) => {
    const t = (i / 10) * Math.PI * 2;
    return drum(0.035, 0.02, 0.53, 1.33, '#cfe6ec', Math.cos(t) * 0.9, Math.sin(t) * 0.9, 5);
  }),
  drum(0.02, 0.05, 1.75, 2.3, '#dceef2', 0, 0, 6),
];
const posts = (): BufferGeometry[] => SIDES.map((s) => box(0.1, 2.8, 0.1, s * 1.3, 1.4, 0, '#3a3d40'));

/** How much each corner of a shape is lit by a kiosk's lamp at night. */
function lamplit(g: BufferGeometry, light: (x: number, y: number, z: number) => number): BufferGeometry {
  const at = g.getAttribute('position');
  if (!g.hasAttribute('wear')) g.setAttribute('wear', new Float32BufferAttribute(new Float32Array(at.count * 2), 2));
  return g.setAttribute('lamp', new Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => light(at.getX(i), at.getY(i), at.getZ(i))), 1));
}

/** Traffic lights shine brighter than what a lamp lights. */
const SIGNAL = 0.9;
/** In place of the lamp light: this part is left out of the picture, and only casts a shadow. */
const SHADOW_ONLY = -1;

const material = change(grimy(surfaceOf({ vertexColors: true })), 'street-objects', (shader) => {
  shader.uniforms.uNight = night;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float lamp;\nattribute vec2 wear;\nvarying float vLamp;\nvarying vec2 vWear;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWear = wear;\nvLamp = max(lamp, 0.0);\nif (lamp < 0.0) transformed = vec3(0.0);');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying float vLamp;\nvarying vec2 vWear;\nuniform float uNight;\n${NOISE}\n${WORN_PAINT}`)
    .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
if (vWear.x > 0.5) {
  // How bright its paint is, from 0 for bare metal and white to 1.
  float vivid = smoothstep(0.08, 0.3, max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b) - min(min(diffuseColor.r, diffuseColor.g), diffuseColor.b));
  diffuseColor.rgb = wornPaint(diffuseColor.rgb, vWear, vWear.y);
  // Hands, dust and rust also show on white and grey parts, where faded paint doesn't.
  diffuseColor.rgb *= 1.0 - (1.0 - 0.6 * vivid) * vec3(0.24, 0.3, 0.38) * smoothstep(0.4, 0.72, fxCloud(vWear * vec2(3.1, 2.2) + 11.0));
  float rust = smoothstep(0.62, 0.78, fxNoise(vWear * vec2(17.0, 4.0) + 60.0)) * smoothstep(0.42, 0.62, fxCloud(vWear * 2.3 + 8.0));
  // From far away a spot of rust is smaller than a pixel. Its average takes over there, so nothing sparkles.
  rust = mix(rust, 0.08, smoothstep(0.012, 0.04, max(fwidth(vWear.x), fwidth(vWear.y))));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.085, 0.035), 0.65 * (1.0 - 0.85 * vivid) * rust);
}`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.76, 0.46) * vLamp * uNight * 0.75;');
});

/** Kiosks, bus stops, fountains, bins, café tables and other small things on the sidewalks, in one draw call. It also casts the shadows of the street lamps, and has the columns of the Chamber of Commerce. */
export function StreetObjects({ area, places, lamps }: { area: Area; places: StreetPlaces; lamps: readonly Post[] }) {
  const geometry = useMemo(() => {
    const none = () => 0;
    const set = <P extends Placed>(list: readonly P[], make: (p: P) => BufferGeometry[], y = 0.1, light: typeof kioskLight = none) => list.flatMap((p) =>
      make(p).map((g) => lamplit(g, light).rotateY(p.turn).translate(p.at[0], y, p.at[1])));
    const real = (map: ReadonlyMap<string, [number, number]>): Placed[] => [...map].map(([key, at]) => ({ key, at, turn: 0 }));
    const casters = { 1: lampCaster(1), 2: lampCaster(2) };
    return mergeGeometries([
      ...set(lamps.map(({ at, turn, arms }) => ({ key: '', at, turn, arms })), ({ arms }) => [casters[arms].clone()], 0, () => SHADOW_ONLY),
      ...set(places.kiosks, kiosk, 0.1, kioskLight), ...set(places.ads, ad), ...set(places.tables, table), ...set(places.pots, pot),
      ...set(places.bins, bin), ...set(real(TAPS), tap), ...set(real(FOUNTAINS), fountain, 0.04),
      ...set(MASTS, mast), ...set(MASTS, mastLights, 0.1, () => SIGNAL),
      ...area.buildings.filter((b) => b.id === AMIR).map(amirFront).flatMap(({ at, turn }) => amirModel().map((g) => lamplit(g, amirLight).rotateY(turn).translate(at[0], 0, at[1]))),
      ...[...metropoleModel(area.buildings), ...strandModel(area.buildings)].map((g) => lamplit(g, none)),
      ...chamberColumns(area).flatMap(({ at, turn, tall }) => chamberColumn(tall).map((g) => lamplit(g, none).rotateY(turn).translate(at[0], 0, at[1]))),
      ...set(places.stops.map((s) => ({ key: s.id, at: [s.at[0], s.at[2]], turn: s.turn })), posts, 0),
    ]);
  }, [area, places, lamps]);
  return <mesh geometry={geometry} material={material} castShadow receiveShadow />;
}
