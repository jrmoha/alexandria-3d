import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  BoxGeometry, type BufferGeometry, ExtrudeGeometry, type Group, Shape,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tramNow } from '../life/shared.ts';
import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { curved, ONE_BED } from '../shared/tram.ts';
import { address } from '../state/address.ts';
import { stripGeometry } from './geometry/flat.ts';
import { painted, paintedBox as box } from './geometry/painted.ts';
import { NOISE } from './glsl.ts';
import { groundMaterial } from './groundMaterial.ts';
import { night } from './night.ts';
import { WIRE } from './station.ts';
import { bedOf, createTimetable, createTrack, distanceAlong, offsetLine, pointAt } from './tramPath.ts';
import { change, mirroring, surfaceOf } from './materials.ts';

const CAR = 13;
const CAR_GAP = 0.7;
const CARS = [-1, 1].map((side) => (side * (CAR + CAR_GAP)) / 2);
const BOGIE = CAR * 0.32;
const RAIL = 0.72;
const BED = 2.6;
const BED_TOP = 0.12;
/** Rails in a street lie nearly level with it, so that cars can cross them. */
const RAIL_TOP = 0.015;
/** The wheels reach 3 cm above the car's own zero. */
const CAR_AT = BED_TOP + RAIL_TOP - 0.03;

const BLUE = '#17439c';
const CREAM = '#eadfb9';

/** A layer of the car: its outline seen from above, with rounded ends, from one height to another. */
function layer(low: number, high: number, hex: string, inset = 0): BufferGeometry {
  const [x, z, r] = [1.25 - inset, CAR / 2 - inset, 0.55];
  const outline = new Shape();
  outline.moveTo(-x + r, -z);
  outline.lineTo(x - r, -z).quadraticCurveTo(x, -z, x, -z + r * 0.7);
  outline.lineTo(x, z - r * 0.7).quadraticCurveTo(x, z, x - r, z);
  outline.lineTo(-x + r, z).quadraticCurveTo(-x, z, -x, z - r * 0.7);
  outline.lineTo(-x, -z + r * 0.7).quadraticCurveTo(-x, -z, -x + r, -z);
  const shape = new ExtrudeGeometry(outline, { depth: high - low, bevelEnabled: false, curveSegments: 4 });
  return painted(shape.rotateX(-Math.PI / 2).translate(0, low, 0), hex);
}

const DOOR_AT = [-4.9, 0, 4.9];
const WINDOW_AT = [-3.75, -2.65, -1.55, 1.55, 2.65, 3.75];
const ENDS = [-1, 1];
const REACH = WIRE - CAR_AT;

// The blue and cream cars of the Raml line, from the photos listed in docs/reference/buildings.md.
const body = mergeGeometries([
  box(2.1, 0.5, CAR - 1.6, 0, 0.42, 0, '#26282b'),
  ...[-BOGIE, BOGIE].flatMap((z) => [-0.85, 0.85].map((z2) => box(1.7, 0.66, 0.66, 0, 0.36, z + z2, '#1a1b1d'))),
  layer(0.55, 1.72, BLUE),
  layer(1.72, 3, CREAM),
  layer(3, 3.24, BLUE),
  layer(3.24, 3.38, '#2856aa', 0.22),
  ...ENDS.flatMap((s) => [
    // The dark sign box above the windscreen, the bar between its halves, headlights, bumper and coupling.
    box(1.2, 0.24, 0.1, 0, 3.1, (s * CAR) / 2, '#15181c'),
    box(0.06, 0.86, 0.08, 0, 2.36, (s * CAR) / 2, CREAM),
    ...ENDS.map((x) => box(0.24, 0.34, 0.08, x * 0.72, 1.3, (s * CAR) / 2, '#d9d6c8')),
    box(1.9, 0.14, 0.24, 0, 0.62, (s * CAR) / 2, '#3a3d40'),
    box(0.22, 0.2, 0.6, 0, 0.5, s * (CAR / 2 + 0.2), '#2b2d30'),
  ]),
  ...ENDS.flatMap((x) => [
    ...DOOR_AT.map((z) => box(0.03, 2.2, 1.2, x * 1.25, 1.72, z, '#c9bf9c')),
    ...DOOR_AT.map((z) => box(0.05, 2.2, 0.04, x * 1.25, 1.72, z, '#55575a')),
    // Air slats above the windows.
    ...[2.78, 2.86, 2.94].map((y) => box(0.03, 0.035, CAR - 2.2, x * 1.25, y, 0, '#b8ad89')),
  ]),
  // The frame on the roof that takes current from the wire.
  ...[-0.55, 0.55].flatMap((x) => [-1.1, 1.1].map((z) => box(0.07, 0.62, 0.07, x, 3.65, z, '#3f4448'))),
  box(1.3, 0.08, 2.5, 0, 3.98, 0, '#4a4f53'),
  ...[-0.5, 0.5].flatMap((x) => [
    box(0.06, 0.06, 1.3, x, 4.33, 0.42, '#3f4448', 0.55),
    box(0.06, 0.06, 1.35, x, 5.02, 0.42, '#3f4448', -0.6),
  ]),
  box(1.7, 0.06, 0.12, 0, REACH, -0.1, '#2b2d30'),
  box(1.7, 0.06, 0.12, 0, REACH, 0.2, '#2b2d30'),
]);
const glass = mergeGeometries([
  ...ENDS.flatMap((s) => ENDS.map((x) => new BoxGeometry(0.76, 0.8, 0.05).translate(x * 0.43, 2.36, (s * CAR) / 2))),
  ...ENDS.flatMap((x) => [
    ...WINDOW_AT.map((z) => new BoxGeometry(0.03, 0.78, 0.92).translate(x * 1.25, 2.28, z)),
    ...DOOR_AT.flatMap((z) => ENDS.map((k) => new BoxGeometry(0.05, 1.25, 0.36).translate(x * 1.25, 2.02, z + k * 0.29))),
  ]),
]);
const bodyMaterial = surfaceOf({ vertexColors: true, roughness: 0.5, sheen: 0.3 });
// The rails lie in dark asphalt, and wheels keep their tops bright, as in the photos listed in docs/reference/buildings.md.
const bedMaterial = groundMaterial('#64666a', 'track');
/** From far away a rail is thinner than a pixel. There it takes the look of the bed, so it doesn't break into dashes that flicker. */
const railMaterial = change(surfaceOf({ color: '#cfccc4', roughness: 0.27, metalness: 0.9, sheen: 1 }), 'rail', (shader) => {
  shader.uniforms.uNight = night;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec2 along;\nvarying vec2 vRail;\nvarying vec2 vAcross;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRail = position.xz;\nvAcross = along;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec2 vRail;\nvarying vec2 vAcross;\nuniform float uNight;\n${NOISE}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
// Wheels polish the middle of the top. Its edges stay dark with rust, and so do short stretches where sand and oil lie.
float dull = clamp(smoothstep(0.024, 0.024 + max(0.01, fwidth(vAcross.y)), abs(vAcross.y)) + 0.35 * smoothstep(0.45, 0.75, fxCloud(vec2(vAcross.x * 0.7, vAcross.y * 9.0))), 0.0, 1.0);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.06, 0.045), 0.85 * dull);
float railFar = smoothstep(0.06, 0.4, min(length(dFdx(vRail)), length(dFdy(vRail))));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.105, 0.105, 0.108), railFar);`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n// Fine scratches along the rail break the shine up.\nroughnessFactor = mix(roughnessFactor + 0.16 * fxNoise(vec2(vAcross.x * 1.5, vAcross.y * 400.0)) * (1.0 - smoothstep(0.0008, 0.002, fwidth(vAcross.y))), 0.85, max(railFar, dull));')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - max(railFar, dull);')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
// The top of a rail is a little round, so a narrow strip of it always mirrors the light.
// It fades before it gets narrower than a pixel, or it would flicker.
float railNear = 1.0 - smoothstep(0.008, 0.022, fwidth(vAcross.y));
vec3 railX = dFdx(vViewPosition);
vec3 railY = dFdy(vViewPosition);
vec3 over = dFdx(vAcross.y) * cross(railY, normal) + dFdy(vAcross.y) * cross(normal, railX);
normal = normalize(normal - sign(dot(railX, cross(railY, normal))) * normalize(over + 1e-9) * clamp(vAcross.y / 0.03, -1.0, 1.0) * 0.45 * railNear);`)
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n// A bright line along the middle, where the wheels run.\nreflectedLight.indirectSpecular *= 1.0 + mix(1.1, 0.25, uNight) * railNear * (1.0 - smoothstep(0.0, 0.012, abs(vAcross.y - 0.004))) * (1.0 - dull);');
});
const glassMaterial = mirroring(surfaceOf({ color: '#22343d', emissive: '#ffdca0' }), 'everywhere');

function useTram(area: Area, { line, second }: NonNullable<Area['tram']>) {
  return useMemo(() => {
    const tracks = (second ? [line, second] : [line]).map(curved);
    const track = createTrack(tracks[0]!);
    const half = CAR + CAR_GAP;
    const gap = (p: Pt) => {
      const q = pointAt(track, distanceAlong(track, p));
      return Math.hypot(p[0] - q[0], p[1] - q[1]);
    };
    const stop = area.places.filter((p) => p.kind === 'tram_stop').toSorted((a, b) => gap(a.at) - gap(b.at))[0];
    // OSM marks where the front stops. The rest of the tram stands beside the platform.
    const middle = stop ? distanceAlong(track, stop.at) - half : track.length / 2;
    const station = Math.min(track.length - half, Math.max(half, middle));
    return {
      track,
      station,
      timetable: createTimetable(half, station, track.length - half),
      // Counted from another number on each track, so they don't share their stains.
      bed: stripGeometry(tracks.map((t, i) => bedOf(t, tracks[1 - i], BED / 2, ONE_BED, i * 517.3))),
      rails: stripGeometry(tracks.flatMap((t, i) => [RAIL, -RAIL].map((by) => bedOf(offsetLine(t, by), undefined, 0.04, 0, i * 517.3 + by * 90)))),
    };
  }, [area, line, second]);
}

export function Tram({ area, tram }: { area: Area; tram: NonNullable<Area['tram']> }) {
  const { track, station, timetable, bed, rails } = useTram(area, tram);
  const cars = useRef<Group>(null);
  const seconds = useRef(0);
  const last = useRef(0);

  useFrame((_, delta) => {
    glassMaterial.emissiveIntensity = night.value * 0.8;
    seconds.current += Math.min(delta, 0.5);
    const middle = address.still ? station : timetable.positionAt(seconds.current);
    tramNow.moving = Math.abs(middle - last.current) > 0.001;
    last.current = middle;
    cars.current?.children.forEach((car, i) => {
      const center = middle + CARS[i]!;
      const back = pointAt(track, center - BOGIE);
      const front = pointAt(track, center + BOGIE);
      tramNow.cars[i] = pointAt(track, center);
      car.position.set((back[0] + front[0]) / 2, CAR_AT, (back[1] + front[1]) / 2);
      car.rotation.y = Math.atan2(front[0] - back[0], front[1] - back[1]);
    });
  });

  return (
    <>
      <mesh geometry={bed} position-y={BED_TOP} material={bedMaterial} receiveShadow />
      <mesh geometry={rails} position-y={BED_TOP + RAIL_TOP} material={railMaterial} receiveShadow />
      <group ref={cars}>
        {CARS.map((offset) => (
          <group key={offset}>
            <mesh geometry={body} material={bodyMaterial} castShadow />
            <mesh geometry={glass} material={glassMaterial} />
          </group>
        ))}
      </group>
    </>
  );
}
