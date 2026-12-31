import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { type DirectionalLight, Object3D, Vector3 } from 'three';
import { useClock } from '../state/clock.ts';
import { night } from './night.ts';
import { HAZE, skyLight } from './skyLight.ts';
import { skyMap } from './skyMap.ts';
import { skyAt, snapToShadowPixel } from './sun.ts';
import { blendSunShadows, FAR, FINE_LAYER, NEAR, pictureFor } from './sunShadows.ts';

blendSunShadows();

const LIGHT_DISTANCE = 200;

const ahead = new Vector3();

/** Sun or moon, sky color and haze for the time on the clock. Its shadows come in two pictures, see sunShadows.ts. */
export function Lighting() {
  const hour = useClock((s) => s.hour);
  const sky = useMemo(() => skyAt(hour), [hour]);
  const sun = useRef<DirectionalLight>(null);
  const near = useRef<DirectionalLight>(null);
  const targets = useMemo(() => ({ far: new Object3D(), near: new Object3D() }), []);
  const frame = useRef(0);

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
    skyLight.uStars.value = sky.stars;
    skyLight.uGlow.value = sky.glow;
    skyLight.uPath.value.copy(sky.path);
    map.draw(sky.ground, sky.ambient);
  }, [sky, map]);

  useLayoutEffect(() => {
    near.current?.shadow.camera.layers.enable(FINE_LAYER);
    for (const light of [sun.current, near.current]) {
      if (!light) continue;
      light.shadow.autoUpdate = false;
      light.shadow.needsUpdate = true;
    }
  }, []);

  useFrame(({ camera }) => {
    const picture = pictureFor(frame.current++);
    const light = picture === 'far' ? sun.current : near.current;
    if (!light) return;
    // The near one reaches farther to the front, where you look.
    camera.getWorldDirection(ahead).setY(0).normalize().multiplyScalar(picture === 'far' ? 0 : NEAR.ahead).add(camera.position);
    const { half, pixels } = picture === 'far' ? FAR : NEAR;
    const center = snapToShadowPixel(ahead, sky.direction, (half * 2) / pixels);
    targets[picture].position.copy(center);
    light.position.copy(center).addScaledVector(sky.direction, LIGHT_DISTANCE);
    light.shadow.needsUpdate = true;
  });

  return (
    <>
      <color attach="background" args={[sky.sky]} />
      <fog attach="fog" args={[sky.sky, HAZE.from, HAZE.to]} />
      {/* The night sky alone would leave streets without lamps black. Little of it comes back up from dark roads, so walls get less. */}
      <hemisphereLight args={['#d2cfd0', '#38332e']} intensity={sky.cityGlow} />
      <primitive object={targets.far} />
      <primitive object={targets.near} />
      {/* The shader counts on this order: first the light that shines, then the one that only carries the near shadows. */}
      <directionalLight
        ref={sun}
        target={targets.far}
        color={sky.color}
        intensity={sky.intensity}
        castShadow
        shadow-mapSize={[FAR.pixels, FAR.pixels]}
        shadow-radius={FAR.radius}
        shadow-normalBias={0.12}
        shadow-bias={-0.0004}
      >
        <orthographicCamera attach="shadow-camera" args={[-FAR.half, FAR.half, FAR.half, -FAR.half, 1, LIGHT_DISTANCE * 2]} />
      </directionalLight>
      <directionalLight
        ref={near}
        target={targets.near}
        intensity={0}
        castShadow
        shadow-mapSize={[NEAR.pixels, NEAR.pixels]}
        shadow-radius={NEAR.radius}
        shadow-normalBias={0.06}
        shadow-bias={-0.0001}
      >
        <orthographicCamera attach="shadow-camera" args={[-NEAR.half, NEAR.half, NEAR.half, -NEAR.half, 1, LIGHT_DISTANCE * 2]} />
      </directionalLight>
    </>
  );
}
