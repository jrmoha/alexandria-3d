import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { type DirectionalLight, Object3D } from 'three';
import { useClock } from '../state/clock.ts';
import { night } from './night.ts';
import { skyLight } from './skyLight.ts';
import { skyMap } from './skyMap.ts';
import { skyAt, snapToShadowPixel } from './sun.ts';

const SHADOW_HALF = 75;
const SHADOW_PIXELS = 2048;
const LIGHT_DISTANCE = 200;

/** Sun or moon, sky color and haze for the time on the clock. The only light that casts shadows. */
export function Lighting() {
  const hour = useClock((s) => s.hour);
  const sky = useMemo(() => skyAt(hour), [hour]);
  const light = useRef<DirectionalLight>(null);
  const target = useMemo(() => new Object3D(), []);

  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const map = useMemo(() => skyMap(gl, scene), [gl, scene]);
  useLayoutEffect(() => () => map.dispose(), [map]);

  useLayoutEffect(() => {
    night.value = sky.night;
    skyLight.uHorizon.value.copy(sky.sky);
    skyLight.uZenith.value.copy(sky.zenith);
    skyLight.uSunColor.value.copy(sky.color);
    skyLight.uSunDir.value.copy(sky.direction);
    skyLight.uSunUp.value = Math.min(1, Math.max(0, sky.direction.y + 0.05) * 8);
    map.draw(sky.ground, sky.ambient);
  }, [sky, map]);

  useFrame(({ camera }) => {
    if (!light.current) return;
    const center = snapToShadowPixel(camera.position, sky.direction, (SHADOW_HALF * 2) / SHADOW_PIXELS);
    target.position.copy(center);
    light.current.position.copy(center).addScaledVector(sky.direction, LIGHT_DISTANCE);
  });

  return (
    <>
      <color attach="background" args={[sky.sky]} />
      <fog attach="fog" args={[sky.sky, 200, 1000]} />
      {/* The night sky alone would leave streets without lamps black. */}
      <hemisphereLight args={['#d2cfd0', '#857d72']} intensity={sky.cityGlow} />
      <primitive object={target} />
      <directionalLight
        ref={light}
        target={target}
        color={sky.color}
        intensity={sky.intensity}
        castShadow
        shadow-mapSize={[SHADOW_PIXELS, SHADOW_PIXELS]}
        shadow-normalBias={0.12}
        shadow-bias={-0.0004}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-SHADOW_HALF, SHADOW_HALF, SHADOW_HALF, -SHADOW_HALF, 1, LIGHT_DISTANCE * 2]}
        />
      </directionalLight>
    </>
  );
}
