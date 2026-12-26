import { useFrame } from '@react-three/fiber';
import { type ReactNode, useRef } from 'react';
import type { Group } from 'three';
import type { Pt } from '../shared/geometry.ts';

/** Seen from this high up, nothing stands in the way, so everything is drawn. */
export const HIGH = 20;
/** At street level, rows of buildings hide what is farther away than this. */
const REACH = 280;

/** Draws a landmark only when the camera is near one of its places, or high above the street. */
export function Near({ at, reach = REACH, children }: { at: readonly Pt[]; reach?: number; children: ReactNode }) {
  const group = useRef<Group>(null);
  const wait = useRef(0);
  useFrame(({ camera: { position } }, delta) => {
    wait.current -= delta;
    if (wait.current > 0 || !group.current) return;
    wait.current = 0.25;
    group.current.visible = position.y > HIGH || at.some(([x, z]) => Math.hypot(x - position.x, z - position.z) < reach);
  });
  return <group ref={group}>{children}</group>;
}
