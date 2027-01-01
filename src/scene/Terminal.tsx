import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  BoxGeometry, type BufferGeometry, CylinderGeometry, ExtrudeGeometry,
  Float32BufferAttribute, PlaneGeometry, RepeatWrapping, Shape,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { useClock } from '../state/clock.ts';
import { painted } from './geometry/painted.ts';
import { NOISE, ROUND_COLUMN, WORN_BRICK, WORN_CONCRETE, WORN_PAINT } from './glsl.ts';
import { GRIME_AT, grimy } from './grime.ts';
import { drawing } from './kit/parts.ts';
import { night } from './night.ts';
import { SIDEWALK_TOP } from './sidewalks.ts';
import { BOOKS, CLOCK, CORE, HALL, handAngles, PILLAR, PILLARS, ROOF, STAND, TOWER, TURN } from './terminal.ts';
import { change, surfaceOf } from './materials.ts';

// Read from the photos listed in docs/reference/buildings.md. See docs/decisions/004-shops-from-photos.md for the one shop name.
const [CREAM, CONCRETE, STONE, DARK] = ['#e2cfa4', '#b7a88f', '#e8dcc2', '#23211e'];

/** Where the lamps under the roof hang, as angles around the shops, and how far from the middle. */
const LAMPS = [-0.7, 0, 0.7];
const LAMPS_OUT = CORE.r + 1.7;

const FLOOR = SIDEWALK_TOP + 0.03;
/** The direction of the two arms, which the joints in the concrete follow. */
const ARMS = 0.72;

/** One square meter of bricks, painted over by the color of each wall. */
const brickMap = drawing(256, 256, (c) => {
  c.fillStyle = '#a59c90';
  c.fillRect(0, 0, 256, 256);
  const [wide, high] = [64, 256 / 12];
  for (let row = 0; row < 12; row++) for (let i = -1; i < 4; i++) {
    const light = 205 + ((row * 37 + i * 53 + 90) % 50);
    c.fillStyle = `rgb(${light},${light},${light})`;
    c.fillRect(i * wide + (row % 2) * 32 + 2, row * high + 1.5, wide - 4, high - 3);
  }
});
if (brickMap) brickMap.wrapT = RepeatWrapping;
/** Sizes the bricks: how many meters the shape is across and up. */
function bricks(shape: BufferGeometry, across: number, up: number, hex: string) {
  const uv = shape.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * across, uv.getY(i) * up);
  return painted(shape, hex);
}
const box = (x: number, y: number, z: number, wide: number, high: number, deep: number, hex: string) =>
  painted(new BoxGeometry(wide, high, deep).translate(x, y, z), hex);
/** Says what gets old on a shape, for the shader: nothing, the concrete, the tower's stone or the shops' metal. */
const [CLEAN, OLD_CONCRETE, METAL, SLATS] = [0, 1, -2, -3];
/** The bars on the shops' doors: the height of the lowest, and how far they are apart. */
const BARS = { low: 0.15, apart: 0.2 };
/** Stone of the tower, and how high its top is, because rain runs down from there. */
const stoneTo = (top: number) => -1 - top / 100;
/** On bricks it is a number for each wall, so that no two have the same marks. Those of the tower start at 1. */
const wears = (shape: BufferGeometry, worn: number) =>
  shape.setAttribute('worn', new Float32BufferAttribute(new Float32Array(shape.getAttribute('position').count).fill(worn), 1));
/** For a round column: 2, and how far around it a corner is, and 10 for every column before it. */
const wearsAround = (shape: BufferGeometry, index: number) => {
  const uv = shape.getAttribute('uv');
  return shape.setAttribute('worn', new Float32BufferAttribute(Array.from({ length: uv.count }, (_, i) => 2 + index * 10 + uv.getX(i) * ROUND_COLUMN), 1));
};
/** From a spot's own axes to the map. */
const put = (shapes: BufferGeometry[], [x, z]: Pt, turn = TURN) => shapes.map((s) => s.rotateY(turn).translate(x, 0, z));

function tower() {
  const { half, brick } = TOWER;
  const walls = [0, 1, 2, 3].map((k) =>
    wears(bricks(new PlaneGeometry(half * 2, brick).translate(0, brick / 2, half), half * 2, brick, '#a85c3e').rotateY((k * Math.PI) / 2), k + 1));
  /** The clock and the tall window are on the front and on the back. */
  const faces = [0, Math.PI].flatMap((turn) => [
    ...[
      box(0, 7.9, half, 1.05, 4.7, 0.12, CREAM),
      ...[-0.24, 0, 0.24].map((x) => box(x, 7.9, half + 0.08, 0.05, 4.4, 0.05, CREAM)),
      ...Array.from({ length: 13 }, (_, i) => box(0, 5.8 + i * 0.35, half + 0.08, 0.75, 0.05, 0.05, CREAM)),
    ].map((s) => wears(s, stoneTo(10.25))),
    ...[
      painted(new CylinderGeometry(0.62, 0.62, 0.1, 24).rotateX(Math.PI / 2).translate(0, 11.35, half + 0.03), DARK),
      ...Array.from({ length: 12 }, (_, i) => painted(new BoxGeometry(0.04, 0.1, 0.02).translate(0, 0.43, 0).rotateZ((i * Math.PI) / 6).translate(0, 11.35, half + 0.13), DARK)),
    ].map((s) => wears(s, CLEAN)),
  ].map((s) => s.rotateY(turn)));
  const flags = [[-0.55, ['#b3202a', '#f2f0ea', '#17181a']], [0.55, ['#e3c98a', '#e3c98a', '#d9b45c']]] as const;
  const solid = [
    // The stone crown: four posts with a low wall between them.
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([i = 0, j = 0]) => [
      wears(box(i * 0.72, brick + 0.85, j * 0.72, 0.46, 1.5, 0.46, STONE), stoneTo(brick + 1.6)), wears(box(i * 0.72, brick + 1.68, j * 0.72, 0.3, 0.2, 0.3, STONE), stoneTo(brick + 1.78)),
    ]),
    wears(box(0, brick + 0.6, 0, 1.4, 1, 1.4, STONE), stoneTo(brick + 1.1)), wears(box(0, brick + 0.06, 0, half * 2 + 0.1, 0.14, half * 2 + 0.1, STONE), stoneTo(brick + 0.13)),
    ...faces,
    ...flags.flatMap(([x, stripes]) => [
      painted(new CylinderGeometry(0.035, 0.05, 3, 6).translate(x, brick + 2.6, 0), '#8d8f8c'),
      ...stripes.map((hex, i) => painted(new BoxGeometry(1.15, 0.24, 0.02).rotateZ(-0.35).translate(x - 0.58, brick + 3.62 - i * 0.24, 0), hex)),
    ].map((s) => wears(s, CLEAN))),
  ];
  const glow = [
    ...[0, Math.PI].flatMap((turn) => [
      box(0, 7.9, half + 0.03, 0.75, 4.4, 0.1, '#4a4034').rotateY(turn),
      painted(new CylinderGeometry(0.52, 0.52, 0.1, 24).rotateX(Math.PI / 2).translate(0, 11.35, half + 0.07), '#f0ebdc').rotateY(turn),
    ]),
  ];
  return { walls: put(walls, CLOCK), solid: put(solid, CLOCK), glow: put(glow, CLOCK) };
}

/** The hands of both clock faces, as one shape. */
function hands(hour: number): BufferGeometry {
  const turned = handAngles(hour);
  const hand = (wide: number, long: number, angle: number) =>
    painted(new BoxGeometry(wide, long, 0.02).translate(0, long / 2 - 0.02, 0).rotateZ(-angle).translate(0, 11.35, TOWER.half + 0.14), DARK);
  return mergeGeometries(put([0, Math.PI].flatMap((side) => [hand(0.05, 0.4, turned.minute), hand(0.06, 0.28, turned.hour)].map((s) => s.rotateY(side))), CLOCK));
}

function hall(outline: readonly Pt[]) {
  const shape = new Shape();
  outline.forEach(([x, z], i) => (i ? shape.lineTo(x, z) : shape.moveTo(x, z)));
  const roof = new ExtrudeGeometry(shape, { depth: ROOF.high - ROOF.low, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, ROOF.high, 0);
  // The floor hides the ends of the sidewalk's paving, which stops just inside the outline.
  const floor = new ExtrudeGeometry(shape, { depth: FLOOR, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, FLOOR, 0);
  const { at, r } = CORE;
  // Half a drum that bulges toward the square. Its back is a straight wall.
  const drum = bricks(new CylinderGeometry(r, r, ROOF.low, 28, 1, true, -Math.PI / 2, Math.PI).translate(0, ROOF.low / 2, 0), Math.PI * r, ROOF.low, '#c4926c');
  const back = bricks(new PlaneGeometry(r * 2, ROOF.low).rotateY(Math.PI).translate(0, ROOF.low / 2, 0), r * 2, ROOF.low, '#c4926c');
  // Three shops in grey frames, with metal doors.
  const shops = [-0.95, 0, 0.95].flatMap((t, i) => [
    wears(box(0, 1.5, r - 0.05, 2.9, 3, 0.4, '#6a6462'), METAL), wears(box(0, 1.15, r + 0.14, 2.3, 2.3, 0.06, i === 1 ? '#d5d8d8' : '#b9bcbb'), SLATS),
    ...Array.from({ length: 11 }, (_, k) => wears(box(0, BARS.low + k * BARS.apart, r + 0.18, 2.3, 0.03, 0.02, '#8f9394'), METAL)),
  ].map((s) => s.rotateY(t)));
  const lamps = LAMPS.map((t) => box(0, ROOF.low - 0.05, LAMPS_OUT, 0.4, 0.1, 0.4, '#efe6cf').rotateY(t));
  return {
    walls: put([wears(drum, 0), wears(back, -1)], at),
    solid: put(shops, at),
    worn: [
      ...[painted(roof, CONCRETE), painted(floor, '#a9a294')].map((s) => wears(s, OLD_CONCRETE)),
      ...PILLARS.map(([x, z], i) => wearsAround(painted(new CylinderGeometry(PILLAR, PILLAR, ROOF.low, 14).translate(x, ROOF.low / 2, z), '#a97a64'), i)),
    ],
    glow: put(lamps, at),
  };
}

/** The bookshop's stand: dark green, with shelves of books on the open side. */
function stand(at: Pt) {
  const { wide, deep, high } = STAND;
  const covers = ['#8d3b32', '#d8c48f', '#3d5a73', '#e6e0d0', '#54704d', '#b9793a'];
  return put([
    box(0, high / 2, -0.1, wide, high, deep - 0.2, '#2a4034'), box(0, high + 0.06, 0, wide + 0.5, 0.12, deep + 0.7, '#1f2f27'),
    box(0, 1.15, deep / 2 - 0.18, wide - 0.4, 1.9, 0.04, '#3a2c20'),
    ...[0.55, 1.05, 1.55].flatMap((y, row) => Array.from({ length: 14 }, (_, i) =>
      box((i - 6.5) * 0.21, y, deep / 2 - 0.12, 0.17, 0.34, 0.08, covers[(i * 5 + row * 3) % covers.length]!))),
  ], at);
}

/** At night the lamps under the roof light the concrete around them, and a weak floodlight reaches the tower's crown. */
const stone = change(grimy(surfaceOf({ vertexColors: true })), 'terminal', (shader) => {
  shader.uniforms.uNight = night;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float worn;\nvarying float vWorn;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorn = worn;');
  const lamps = LAMPS.map((t) => [CORE.at[0] + Math.sin(TURN + t) * LAMPS_OUT, CORE.at[1] + Math.cos(TURN + t) * LAMPS_OUT]);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nuniform float uNight;\nvarying float vWorn;\n${NOISE}\n${WORN_CONCRETE}\n${WORN_PAINT}`)
    .replace(GRIME_AT, `(vWorn > 0.5 && abs(facing.y) > 0.5 ? vWhere.xz : ${GRIME_AT})`)
    .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
vec3 facing = normalize(cross(dFdx(vWhere), dFdy(vWhere)));
if (vWorn > 0.5) diffuseColor.rgb = wornConcrete(diffuseColor.rgb, vWhere, facing, vec2(${Math.cos(ARMS).toFixed(4)}, ${(-Math.sin(ARMS)).toFixed(4)}), 1.0, vWhere.y > ${(ROOF.low + 0.01).toFixed(2)} ? ${ROOF.high.toFixed(2)} : ${ROOF.low.toFixed(2)}, vWorn > 1.5 ? vWorn - 2.0 : -1.0);
else if (vWorn < -1.5) {
  // Meters around the shops, so each door has its own marks, and out from them, so that they aren't stretched on the sides of a frame.
  vec2 from = vWhere.xz - vec2(${CORE.at.map((v) => v.toFixed(2)).join(', ')});
  vec2 on = vec2(atan(from.x, from.y) * ${CORE.r.toFixed(2)} + length(from), vWhere.y - ${FLOOR.toFixed(3)});
  if (vWorn < -2.5) {
    // Three slats between two bars: each catches light at its upper edge, and the gap under it is dark. Smaller than about three pixels they fade to their mean.
    float slat = (vWhere.y - ${BARS.low.toFixed(2)}) * ${(3 / BARS.apart).toFixed(1)};
    float fold = fract(slat);
    float pixel = fwidth(slat);
    float shown = 1.0 - smoothstep(0.18, 0.36, pixel);
    float gap = 1.0 - smoothstep(0.1, 0.1 + max(pixel, 0.06), fold) + smoothstep(1.0 - max(pixel * 0.5, 0.03), 1.0, fold);
    diffuseColor.rgb *= 1.0 + shown * (0.16 * (fold - 0.5) - 0.42 * (min(gap, 1.0) - 0.15));
  }
  // Under the roof no rain runs down them.
  diffuseColor.rgb = wornPaint(diffuseColor.rgb, on, on.y, 0.0);
  float rust = smoothstep(0.52, 0.66, fxCloud(on * vec2(2.3, 3.7) + 25.0) + 0.16 * (1.0 - on.y / 0.3)) * (1.0 - smoothstep(0.1, 0.7, on.y));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.085, 0.035) * (0.7 + 0.6 * fxNoise(on * 23.0)), 0.8 * rust);
} else if (vWorn < -0.5) {
  // Only the upright part: a crown has no floor. Moved to a spot of the pattern where more rain ran down.
  if (facing.y < 0.5) diffuseColor.rgb = wornConcrete(diffuseColor.rgb, vWhere + vec3(29.0, 0.0, 7.0), vec3(facing.x, 0.0, facing.z), vec2(${Math.cos(TURN).toFixed(4)}, ${(-Math.sin(TURN)).toFixed(4)}), 1.0, (-vWorn - 1.0) * 100.0, -1.0);
  // Soot in patches, as on the old fronts around it. Read along each side, so it isn't stretched.
  vec2 way = vec2(${Math.cos(TURN).toFixed(4)}, ${(-Math.sin(TURN)).toFixed(4)});
  vec2 flatOn = vec2(dot(vWhere.xz, way), dot(vWhere.xz, vec2(-way.y, way.x)));
  vec2 spot = facing.y > 0.5 ? flatOn : vec2(abs(dot(facing.xz, way)) > 0.5 ? flatOn.y + 37.0 : flatOn.x, vWhere.y);
  diffuseColor.rgb *= 1.0 - 0.4 * smoothstep(0.4, 0.7, fxCloud(spot * vec2(1.3, 0.9) + 33.0));
}`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  float lamp = 0.0;
  ${lamps.map(([x, z]) => `lamp += 1.0 / (1.0 + dot(vWhere.xz - vec2(${x!.toFixed(2)}, ${z!.toFixed(2)}), vWhere.xz - vec2(${x!.toFixed(2)}, ${z!.toFixed(2)})) * 0.45);`).join('\n  ')}
  lamp *= 1.0 - step(${ROOF.low.toFixed(2)} + 0.01, vWhere.y);
  float flood = 0.13 * step(${TOWER.brick.toFixed(2)}, vWhere.y);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.76, 0.46) * (lamp * 0.3 + flood) * uNight;
}`);
});
const brick = change(surfaceOf({ vertexColors: true, map: brickMap, emissiveMap: brickMap, emissive: '#b0552c' }), 'station-bricks', (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float worn;\nflat varying float vWorn;\nvarying vec2 vOn;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorn = worn;\nvOn = uv;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nflat varying float vWorn;\nvarying vec2 vOn;\n${NOISE}\n${WORN_BRICK}`)
    .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
vec3 fresh = diffuseColor.rgb;
diffuseColor.rgb = wornBrick(fresh, vOn, vWorn, vWorn > 0.5 ? ${TOWER.brick.toFixed(2)} : 0.0);`)
    // The floodlight shines on the same marks.
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= diffuseColor.rgb / max(fresh, vec3(0.001));');
});
const lit = surfaceOf({ roughness: 0.35, sheen: 0.6, vertexColors: true, emissive: '#ffc070' });

/** The hall of Raml Station and its clock tower. */
export function Terminal({ area }: { area: Area }) {
  const model = useMemo(() => {
    const outline = area.buildings.find((b) => b.id === HALL)?.outer;
    if (!outline) return null;
    const [t, h] = [tower(), hall(outline)];
    const books = area.places.find((p) => p.id === BOOKS);
    return {
      walls: mergeGeometries([...t.walls, ...h.walls]),
      solid: mergeGeometries([...t.solid, ...h.solid, ...(books ? stand(books.at) : []).map((s) => wears(s, CLEAN)), ...h.worn]),
      glow: mergeGeometries([...t.glow, ...h.glow]),
    };
  }, [area]);
  const hour = useClock((state) => state.hour);
  const clock = useMemo(() => hands(hour), [hour]);
  useEffect(() => () => clock.dispose(), [clock]);
  useFrame(() => {
    // Floodlights shine on the tower after dark.
    brick.emissiveIntensity = night.value * 0.13;
    lit.emissiveIntensity = night.value * 0.8;
  });
  return model && (
    <group name="terminal">
      <mesh geometry={model.walls} material={brick} castShadow receiveShadow />
      <mesh geometry={model.solid} material={stone} castShadow receiveShadow />
      <mesh geometry={model.glow} material={lit} />
      <mesh geometry={clock} material={stone} />
    </group>
  );
}
