import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending, CircleGeometry, Color, CylinderGeometry, type InstancedMesh, type Material,
  Float32BufferAttribute, MeshBasicMaterial, Object3D, type PointLight, ShaderMaterial, SphereGeometry, BufferGeometry, TorusGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { nearestOnSegment, type Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { lampPositions } from './lampPositions.ts';
import { night } from './night.ts';
import { SOFT_LIGHT } from './softLight.ts';
import { change, surfaceOf } from './materials.ts';

const HEIGHT = 5;
/** Two lanterns hang from hooks on each post, as in the photos of the square. */
const ARM = 0.72;
const REAL_LIGHTS = 4;
const OFF = new Color('#cfd2cf');
const ON = new Color('#ffe2ae');

const both = (make: (side: number) => BufferGeometry[]) => [-1, 1].flatMap(make);
const pole = mergeGeometries([
  new CylinderGeometry(0.055, 0.085, HEIGHT + 0.5, 8).translate(0, (HEIGHT + 0.5) / 2, 0),
  new CylinderGeometry(0.15, 0.24, 0.8, 8).translate(0, 0.4, 0),
  new CylinderGeometry(0.13, 0.13, 0.08, 8).translate(0, 0.98, 0),
  new CylinderGeometry(0.1, 0.1, 0.07, 8).translate(0, HEIGHT - 0.3, 0),
  new SphereGeometry(0.09, 8, 6).translate(0, HEIGHT + 0.55, 0),
  ...both((s) => [
    new TorusGeometry(ARM / 2, 0.03, 5, 12, Math.PI).translate((s * ARM) / 2, HEIGHT + 0.3, 0),
    new CylinderGeometry(0.06, 0.27, 0.2, 10).translate(s * ARM, HEIGHT + 0.2, 0),
  ]),
]);
/** The light of a lamp starts between its lanterns, so it would burn out the arms right beside it. Their shades keep it off them. */
const poleMaterial = change(surfaceOf({ color: '#a9aeaa', roughness: 0.5, metalness: 0.3, sheen: 0.7 }), 'lamp-post', (shader) => {
  shader.uniforms.uNight = night;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying float vUp;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = position.y;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vUp;\nuniform float uNight;')
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
float shaded = 1.0 - 0.96 * uNight * smoothstep(${(HEIGHT - 1.5).toFixed(1)}, ${HEIGHT.toFixed(1)}, vUp);
reflectedLight.directDiffuse *= shaded;
reflectedLight.directSpecular *= shaded;`);
});
const bulb = mergeGeometries(both((s) => [new SphereGeometry(0.17, 8, 6).translate(s * ARM, HEIGHT + 0.04, 0)]));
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
  ...SOFT_LIGHT,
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

type Post = { at: Pt; turn: number };
/** Turns the arms across the nearest street. */
function post(at: Pt, streets: Area['streets']): Post {
  const near = streets.filter((s) => s.kind !== 'foot').flatMap((s) => s.line.slice(1).map((b, i) => {
    const q = nearestOnSegment(at, s.line[i]!, b);
    return { q, gap: Math.hypot(q[0] - at[0], q[1] - at[1]) };
  })).toSorted((m, n) => m.gap - n.gap)[0];
  return { at, turn: near ? Math.atan2(at[1] - near.q[1], near.q[0] - at[0]) : 0 };
}

function Instances({ at, geometry, material }: { at: Post[]; geometry: BufferGeometry; material: Material }) {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const place = new Object3D();
    at.forEach(({ at: [x, z], turn }, i) => {
      place.position.set(x, 0, z);
      place.rotation.y = turn;
      place.updateMatrix();
      mesh.current?.setMatrixAt(i, place.matrix);
    });
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current?.computeBoundingSphere();
  }, [at]);
  return <instancedMesh ref={mesh} args={[geometry, material, at.length]} />;
}

export function Lamps({ area }: { area: Area }) {
  const lamps = useMemo(() => lampPositions(area), [area]);
  const posts = useMemo(() => lamps.map((at) => post(at, area.streets)), [lamps, area]);
  const glow = useMemo(() => {
    const points = new BufferGeometry();
    return points.setAttribute('position', new Float32BufferAttribute(posts.flatMap(({ at: [x, z], turn }) =>
      [-ARM, ARM].flatMap((s) => [x + Math.cos(turn) * s, HEIGHT + 0.02, z - Math.sin(turn) * s])), 3));
  }, [posts]);
  const lights = useRef<(PointLight | null)[]>([]);
  const wait = useRef(0);

  useFrame(({ camera }, delta) => {
    bulbMaterial.color.copy(OFF).lerp(ON, night.value);
    for (const light of lights.current) if (light) light.intensity = 24 * night.value;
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
      <Instances at={posts} geometry={pole} material={poleMaterial} />
      <Instances at={posts} geometry={bulb} material={bulbMaterial} />
      <Instances at={posts} geometry={pool} material={poolMaterial} />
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
