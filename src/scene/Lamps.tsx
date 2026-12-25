import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending, CircleGeometry, Color, CylinderGeometry, type InstancedMesh, type Material, Matrix4,
  Float32BufferAttribute, MeshBasicMaterial, MeshLambertMaterial, type PointLight, ShaderMaterial, SphereGeometry, BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { lampPositions } from './lampPositions.ts';
import { night } from './night.ts';

const HEIGHT = 5;
const REAL_LIGHTS = 4;
const OFF = new Color('#cfd2cf');
const ON = new Color('#ffe2ae');

const pole = mergeGeometries([
  new CylinderGeometry(0.05, 0.08, HEIGHT, 6).translate(0, HEIGHT / 2, 0),
  new CylinderGeometry(0.14, 0.18, 0.5, 6).translate(0, 0.25, 0),
]);
const poleMaterial = new MeshLambertMaterial({ color: '#2f3a38' });
const bulb = new SphereGeometry(0.24, 8, 6).translate(0, HEIGHT + 0.15, 0);
const bulbMaterial = new MeshBasicMaterial();
const pool = new CircleGeometry(7, 24).rotateX(-Math.PI / 2).translate(0, 0.2, 0);
/** A soft circle of light on the ground under every lamp. Much cheaper than real lights. */
const poolMaterial = new ShaderMaterial({
  uniforms: { uNight: night },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv * 2.0 - 1.0;
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform float uNight;
    void main() {
      float fade = 1.0 - smoothstep(0.0, 1.0, length(vUv));
      gl_FragColor = vec4(vec3(1.0, 0.72, 0.38) * fade * fade * uNight * 0.32, 1.0);
    }`,
  blending: AdditiveBlending,
  transparent: true,
  depthWrite: false,
});

/** A glow around every bulb: one draw call instead of a screen-wide bloom effect. */
const glowMaterial = new ShaderMaterial({
  uniforms: { uNight: night },
  vertexShader: /* glsl */ `
    varying float vFade;
    void main() {
      vec4 at = modelViewMatrix * vec4(position, 1.0);
      // Toward the camera, so the bulb doesn't cover its own glow.
      at.xyz *= 1.0 - 0.5 / max(-at.z, 1.0);
      vFade = 1.0 - smoothstep(60.0, 260.0, -at.z);
      gl_Position = projectionMatrix * at;
      gl_PointSize = min(1.0 * projectionMatrix[1][1] * 1800.0 / -at.z, 900.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform float uNight;
    varying float vFade;
    void main() {
      float d = 1.0 - min(length(gl_PointCoord - 0.5) * 2.0, 1.0);
      gl_FragColor = vec4(vec3(1.0, 0.74, 0.42) * (pow(d, 5.0) * 0.6 + d * d * 0.12) * uNight * vFade, 1.0);
    }`,
  blending: AdditiveBlending,
  transparent: true,
  depthWrite: false,
});

function Instances({ at, geometry, material }: { at: Pt[]; geometry: BufferGeometry; material: Material }) {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new Matrix4();
    at.forEach(([x, z], i) => mesh.current?.setMatrixAt(i, m.makeTranslation(x, 0, z)));
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current?.computeBoundingSphere();
  }, [at]);
  return <instancedMesh ref={mesh} args={[geometry, material, at.length]} />;
}

export function Lamps({ area }: { area: Area }) {
  const lamps = useMemo(() => lampPositions(area), [area]);
  const glow = useMemo(() => {
    const points = new BufferGeometry();
    return points.setAttribute('position', new Float32BufferAttribute(lamps.flatMap(([x, z]) => [x, HEIGHT + 0.15, z]), 3));
  }, [lamps]);
  const lights = useRef<(PointLight | null)[]>([]);
  const wait = useRef(0);

  useFrame(({ camera }, delta) => {
    bulbMaterial.color.copy(OFF).lerp(ON, night.value);
    for (const light of lights.current) if (light) light.intensity = 70 * night.value;
    wait.current -= delta;
    if (wait.current > 0) return;
    wait.current = 0.25;
    const { x, z } = camera.position;
    const near = lamps.toSorted((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z));
    lights.current.forEach((light, i) => {
      const lamp = near[i];
      if (lamp) light?.position.set(lamp[0], HEIGHT, lamp[1]);
    });
  });

  return (
    <>
      <Instances at={lamps} geometry={pole} material={poleMaterial} />
      <Instances at={lamps} geometry={bulb} material={bulbMaterial} />
      <Instances at={lamps} geometry={pool} material={poolMaterial} />
      <points geometry={glow} material={glowMaterial} />
      {Array.from({ length: REAL_LIGHTS }, (_, i) => (
        <pointLight
          // oxlint-disable-next-line react/no-array-index-key -- a fixed set of lights
          key={i}
          ref={(light) => {
            lights.current[i] = light;
          }}
          color="#ffc98a"
          distance={24}
          intensity={0}
        />
      ))}
    </>
  );
}
