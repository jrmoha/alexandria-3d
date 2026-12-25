import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  BoxGeometry, type BufferGeometry, Color, Float32BufferAttribute, type Group, MeshLambertMaterial,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tramNow } from '../life/shared.ts';
import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { flatGeometry, ribbon } from './geometry/flat.ts';
import { night } from './night.ts';
import { createTimetable, createTrack, distanceAlong, offsetLine, pointAt } from './tramPath.ts';

const CAR = 13;
const CAR_GAP = 0.7;
const CARS = [-1, 1].map((side) => (side * (CAR + CAR_GAP)) / 2);
const BOGIE = CAR * 0.32;
const RAIL = 0.72;

function box(w: number, h: number, l: number, x: number, y: number, z: number, hex: string): BufferGeometry {
  const geometry = new BoxGeometry(w, h, l).translate(x, y, z);
  const { count } = geometry.getAttribute('position');
  const color = new Color(hex).toArray();
  return geometry.setAttribute('color', new Float32BufferAttribute(Array.from({ length: count }, () => color).flat(), 3));
}

const body = mergeGeometries([
  box(2.2, 0.5, CAR - 2, 0, 0.45, 0, '#2b2d30'),
  box(2.5, 1.15, CAR, 0, 1.25, 0, '#2464a8'),
  box(2.52, 0.14, CAR + 0.02, 0, 1.86, 0, '#f1ead6'),
  ...[-1, -0.6, -0.2, 0.2, 0.6, 1].map((z) => box(2.48, 1, 0.3, 0, 2.4, (z * (CAR - 0.3)) / 2, '#f1ead6')),
  box(2.5, 0.35, CAR, 0, 3.05, 0, '#f1ead6'),
  box(2.1, 0.2, CAR - 0.8, 0, 3.32, 0, '#8d9297'),
  box(0.08, 0.9, 1.6, 0, 3.85, 0, '#3a3d40'),
]);
const glass = new BoxGeometry(2.4, 1, CAR - 0.2).translate(0, 2.4, 0);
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
    const middle = stop ? distanceAlong(track, stop.at) : track.length / 2;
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
