import { useThree } from '@react-three/fiber';
import { useLayoutEffect } from 'react';
import type { PerspectiveCamera } from 'three';

type View = { from: [number, number]; to: [x: number, y: number, z: number]; fov: number };

/** Where free photos of these places were taken, roughly. Listed in docs/reference/buildings.md. */
export const PHOTO_VIEWS: Record<string, View> = {
  'photo-1': { from: [80, -80], to: [52, 10, -62], fov: 62 },
  'photo-2': { from: [-66, -72], to: [-122, 11, -48], fov: 62 },
  'photo-3': { from: [-72, 8], to: [-73, 17, 60], fov: 68 },
  'photo-4': { from: [-56, 92], to: [-41, 8, 106], fov: 72 },
  'photo-5': { from: [-54, 98], to: [-70, 20, 128], fov: 75 },
  'photo-6': { from: [-27, 77], to: [-86, 10, 134], fov: 65 },
};

/** Stands where a photo was taken. Open with ?view=photo-1 to photo-6. */
export function PhotoCamera({ view }: { view: View }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  useLayoutEffect(() => {
    camera.position.set(view.from[0], 1.7, view.from[1]);
    camera.lookAt(...view.to);
    // oxlint-disable-next-line react/immutability -- the camera is a three.js object, not React state
    camera.fov = view.fov;
    camera.updateProjectionMatrix();
  }, [camera, view]);
  return null;
}
