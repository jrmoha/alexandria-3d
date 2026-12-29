import { useThree } from '@react-three/fiber';
import { useLayoutEffect } from 'react';
import type { PerspectiveCamera } from 'three';
import { EYE_HEIGHT } from '../player/motion.ts';
import type { View } from '../shared/views.ts';

/** Stands at one of the fixed views, such as ?view=photo-1. */
export function PhotoCamera({ view }: { view: View }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  useLayoutEffect(() => {
    camera.position.set(view.from[0], view.up ?? EYE_HEIGHT, view.from[1]);
    camera.lookAt(...view.to);
    // oxlint-disable-next-line react/immutability -- the camera is a three.js object, not React state
    camera.fov = view.fov;
    camera.updateProjectionMatrix();
  }, [camera, view]);
  return null;
}
