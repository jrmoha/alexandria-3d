import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending, CircleGeometry, Color, CylinderGeometry, type InstancedMesh, type Material,
  Float32BufferAttribute, InstancedBufferAttribute, MeshBasicMaterial, Object3D, type PointLight, ShaderMaterial, SphereGeometry, BufferGeometry, TorusGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Area } from '../shared/schema.ts';
import { NOISE } from './glsl.ts';
import { ARM, armsOf, LAMP_HEIGHT as HEIGHT, lampPosts, type Post } from './lampPosts.ts';
import { lampPositions } from './lampPositions.ts';
import { night } from './night.ts';
import { SOFT_LIGHT } from './softLight.ts';
import { change, surfaceOf } from './materials.ts';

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
    .replace('#include <common>', '#include <common>\nattribute float arms;\nvarying float vUp;\nvarying vec2 vRust;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
// A lamp with one arm folds the other one into its post, so all posts stay one draw call.
if (arms < 1.5 && position.x < -0.1 && position.y > ${(HEIGHT - 0.1).toFixed(2)}) transformed = vec3(0.0, ${HEIGHT.toFixed(1)}, 0.0);
vUp = position.y;\nvRust = vec2(position.x + 0.7 * position.z, position.y) + fract(instanceMatrix[3].xz * 0.137) * 40.0;`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying float vUp;\nvarying vec2 vRust;\nuniform float uNight;\n${NOISE}`)
    .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
{
  // Rust comes through the paint, most of it low down, where the street splashes up.
  float low = 1.0 - smoothstep(0.4, 3.2, vUp);
  float rust = smoothstep(0.5, 0.64, fxNoise(vRust * vec2(13.0, 2.6))) * (0.3 + 0.7 * low);
  diffuseColor.rgb *= 0.78 + 0.32 * fxCloud(vRust * vec2(5.0, 1.1));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.082, 0.03), 0.85 * rust);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.25, 0.215, 0.165), 0.7 * (1.0 - smoothstep(0.05, 1.2, vUp + 0.5 * fxNoise(vRust * 6.0))));
}`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
float shaded = 1.0 - 0.96 * uNight * smoothstep(${(HEIGHT - 1.5).toFixed(1)}, ${HEIGHT.toFixed(1)}, vUp);
// At night the bright sidewalk throws light back onto the base.
reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1.0, 0.74, 0.45) * 0.14 * uNight * (1.0 - smoothstep(0.1, 2.2, vUp));
reflectedLight.directDiffuse *= shaded;
reflectedLight.directSpecular *= shaded;`);
});
/** One under each lantern, so a lamp with two has two of these. */
const bulb = new SphereGeometry(0.17, 8, 6);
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

function Instances({ at, geometry, material, up = 0 }: { at: Omit<Post, 'arms'>[]; up?: number; geometry: BufferGeometry; material: Material }) {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const place = new Object3D();
    at.forEach(({ at: [x, z], turn }, i) => {
      place.position.set(x, up, z);
      place.rotation.y = turn;
      place.updateMatrix();
      mesh.current?.setMatrixAt(i, place.matrix);
    });
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current?.computeBoundingSphere();
  }, [at, up]);
  return <instancedMesh ref={mesh} args={[geometry, material, at.length]} />;
}

export function Lamps({ area }: { area: Area }) {
  const lamps = useMemo(() => lampPositions(area), [area]);
  const posts = useMemo(() => lampPosts(area), [area]);
  const shape = useMemo(() => pole.clone().setAttribute('arms', new InstancedBufferAttribute(new Float32Array(posts.map((p) => p.arms)), 1)), [posts]);
  const bulbs = useMemo(() => posts.flatMap((p) => armsOf(p).map((s) => ({ turn: p.turn, at: [p.at[0] + Math.cos(p.turn) * s * ARM, p.at[1] - Math.sin(p.turn) * s * ARM] as Post['at'] }))), [posts]);
  const glow = useMemo(() => {
    const points = new BufferGeometry();
    return points.setAttribute('position', new Float32BufferAttribute(bulbs.flatMap(({ at: [x, z] }) => [x, HEIGHT + 0.02, z]), 3));
  }, [bulbs]);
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
      <Instances at={posts} geometry={shape} material={poleMaterial} />
      <Instances at={bulbs} up={HEIGHT + 0.04} geometry={bulb} material={bulbMaterial} />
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
