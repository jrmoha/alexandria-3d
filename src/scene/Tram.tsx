import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  BoxGeometry, type BufferGeometry, Color, ExtrudeGeometry, Float32BufferAttribute, type Group, MeshLambertMaterial, Shape,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tramNow } from '../life/shared.ts';
import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { flatGeometry, ribbon } from './geometry/flat.ts';
import { night } from './night.ts';
import { WIRE } from './station.ts';
import { createTimetable, createTrack, distanceAlong, offsetLine, pointAt } from './tramPath.ts';

const CAR = 13;
const CAR_GAP = 0.7;
const CARS = [-1, 1].map((side) => (side * (CAR + CAR_GAP)) / 2);
const BOGIE = CAR * 0.32;
const RAIL = 0.72;

const BLUE = '#17439c';
const CREAM = '#eadfb9';

/** One flat color for a whole piece, so all pieces merge into one shape. */
function painted(shape: BufferGeometry, hex: string): BufferGeometry {
  const geometry = shape.index ? shape.toNonIndexed() : shape;
  const { count } = geometry.getAttribute('position');
  const color = new Color(hex).toArray();
  return geometry.setAttribute('color', new Float32BufferAttribute(Array.from({ length: count }, () => color).flat(), 3));
}
const box = (w: number, h: number, l: number, x: number, y: number, z: number, hex: string, tilt = 0) =>
  painted(new BoxGeometry(w, h, l).rotateX(tilt).translate(x, y, z), hex);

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
const REACH = WIRE - 0.12;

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
const glassMaterial = new MeshLambertMaterial({ color: '#22343d', emissive: '#ffdca0' });

function useTram(area: Area, line: Pt[]) {
  return useMemo(() => {
    const track = createTrack(line);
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
      timetable: createTimetable(half, station, track.length - half),
      bed: flatGeometry(ribbon(line, 2.6)),
      rails: flatGeometry([RAIL, -RAIL].flatMap((by) => ribbon(offsetLine(line, by), 0.12))),
    };
  }, [area, line]);
}

export function Tram({ area, line }: { area: Area; line: Pt[] }) {
  const { track, timetable, bed, rails } = useTram(area, line);
  const cars = useRef<Group>(null);
  const seconds = useRef(0);
  const last = useRef(0);

  useFrame((_, delta) => {
    glassMaterial.emissiveIntensity = night.value * 0.8;
    seconds.current += Math.min(delta, 0.5);
    const middle = timetable.positionAt(seconds.current);
    tramNow.moving = Math.abs(middle - last.current) > 0.001;
    last.current = middle;
    cars.current?.children.forEach((car, i) => {
      const center = middle + CARS[i]!;
      const back = pointAt(track, center - BOGIE);
      const front = pointAt(track, center + BOGIE);
      tramNow.cars[i] = pointAt(track, center);
      car.position.set((back[0] + front[0]) / 2, 0.12, (back[1] + front[1]) / 2);
      car.rotation.y = Math.atan2(front[0] - back[0], front[1] - back[1]);
    });
  });

  return (
    <>
      <mesh geometry={bed} position-y={0.12} receiveShadow>
        <meshLambertMaterial color="#a39a88" />
      </mesh>
      <mesh geometry={rails} position-y={0.15}>
        <meshLambertMaterial color="#4a4640" />
      </mesh>
      <group ref={cars}>
        {CARS.map((offset) => (
          <group key={offset}>
            <mesh geometry={body} castShadow>
              <meshLambertMaterial vertexColors />
            </mesh>
            <mesh geometry={glass} material={glassMaterial} />
          </group>
        ))}
      </group>
    </>
  );
}
