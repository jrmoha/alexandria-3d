import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending, Color, InstancedBufferAttribute, type InstancedMesh, MeshBasicMaterial, MeshLambertMaterial,
  Object3D, PlaneGeometry, ShaderMaterial,
} from 'three';
import { night } from '../scene/night.ts';
import { shoreEdges } from '../scene/shore.ts';
import { seconds } from '../scene/skyLight.ts';
import type { Pt } from '../shared/geometry.ts';
import { hash } from '../shared/hash.ts';
import { FEATURES } from '../shared/features.ts';
import type { Area } from '../shared/schema.ts';
import { address } from '../state/address.ts';
import { pose } from '../state/pose.ts';
import { benches, benchFloor, type Walker, walkerAt, walkers } from './people.ts';
import { benchGeometry, carGeometry, carLights, gullGeometry, personGeometry } from './shapes.ts';
import { parkedIn, tramNow } from './shared.ts';
import { carOutline, createTraffic } from './traffic.ts';
import { change, surfaceOf } from '../scene/materials.ts';

const CARS = 26;
const PEOPLE = 90;
const GULLS = 14;
const ROAD_Y = 0.1;
const PAINT = ['#e9e7e1', '#c9ccce', '#8d9499', '#2a2d31', '#7f1f1f', '#28456b', '#b9a37c', '#35513f'];
const CLOTHES = ['#e8e4da', '#36506e', '#7b2f33', '#4d6650', '#c08a3e', '#5b5470', '#2b2b30', '#9fb4c4', '#a4586a'];

const place = new Object3D();
const put = (mesh: InstancedMesh | null, i: number, at: Pt, y: number, turn: number, scale = 1) => {
  place.position.set(at[0], y, at[1]);
  place.rotation.set(0, turn, 0);
  place.scale.setScalar(scale);
  place.updateMatrix();
  mesh?.setMatrixAt(i, place.matrix);
};
const tint = (mesh: InstancedMesh | null, i: number, hex: string) => mesh?.setColorAt(i, new Color(hex));

const paintwork = surfaceOf({ vertexColors: true, roughness: 0.35, sheen: 0.8 });
const wood = surfaceOf({ vertexColors: true, roughness: 0.75, sheen: 0.2 });
const lamps = new MeshBasicMaterial({ vertexColors: true });
const LIGHTS_OFF = new Color(0.55, 0.55, 0.55);
const LIGHTS_ON = new Color(1.6, 1.6, 1.6);
const beam = new ShaderMaterial({
  uniforms: { uNight: night },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform float uNight;
    void main() {
      float along = 1.0 - vUv.y;
      float side = abs(vUv.x - 0.5) * 2.0 / (0.35 + 0.65 * vUv.y);
      float light = smoothstep(0.0, 0.12, vUv.y) * along * along * (1.0 - smoothstep(0.4, 1.0, side));
      gl_FragColor = vec4(vec3(1.0, 0.9, 0.68) * light * uNight * 0.45, 1.0);
    }`,
  blending: AdditiveBlending, transparent: true, depthWrite: false,
});
const beamShape = new PlaneGeometry(4.4, 11).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0.1, 7.4);

/** Moving and parked cars, drawn together. Every fourth car is a black and yellow Alexandria taxi. */
function Cars({ area }: { area: Area }) {
  const { traffic, own, taxis, shapes } = useMemo(() => {
    const parked = parkedIn(area);
    const all = [
      ...Array.from({ length: CARS }, (_, i) => ({ moving: i, parked: null, taxi: i % 3 === 0 })),
      ...parked.map((p, i) => ({ moving: -1, parked: p, taxi: i % 6 === 0 })),
    ];
    return {
      traffic: createTraffic(area, CARS),
      own: all.filter((c) => !c.taxi),
      taxis: all.filter((c) => c.taxi),
      shapes: { own: carGeometry(false), taxi: carGeometry(true), lights: carLights() },
    };
  }, [area]);
  const ownMesh = useRef<InstancedMesh>(null);
  const taxiMesh = useRef<InstancedMesh>(null);
  const lights = useRef<InstancedMesh>(null);
  const beams = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    for (const [list, mesh] of [[own, ownMesh.current], [taxis, taxiMesh.current]] as const) {
      list.forEach((c, i) => {
        if (c.parked) put(mesh, i, c.parked.at, ROAD_Y, c.parked.turn);
        tint(mesh, i, c.taxi ? '#ffffff' : PAINT[hash(`car/${i}`) % PAINT.length]!);
      });
      if (mesh?.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }, [own, taxis]);

  useFrame((_, delta) => {
    traffic.step(Math.min(delta, 0.1), [[pose.x, pose.z], ...tramNow.cars]);
    lamps.color.copy(LIGHTS_OFF).lerp(LIGHTS_ON, night.value);
    for (const [list, mesh] of [[own, ownMesh.current], [taxis, taxiMesh.current]] as const) {
      list.forEach((c, i) => {
        const car = traffic.cars[c.moving];
        if (!car) return;
        const { at, turn } = traffic.placed(car);
        // Cars that enter at the edge of the map grow in quickly.
        const scale = Math.min(1, 0.05 + car.age * 1.5);
        put(mesh, i, at, ROAD_Y, turn, scale);
        put(lights.current, c.moving, at, ROAD_Y, turn, scale);
        put(beams.current, c.moving, at, ROAD_Y, turn, scale);
      });
      if (mesh) mesh.instanceMatrix.needsUpdate = true;
    }
    if (lights.current) lights.current.instanceMatrix.needsUpdate = true;
    if (beams.current) {
      beams.current.instanceMatrix.needsUpdate = true;
      beams.current.visible = night.value > 0.02;
    }
  });
  return (
    <>
      <instancedMesh ref={ownMesh} args={[shapes.own, paintwork, own.length]} frustumCulled={false} castShadow receiveShadow />
      <instancedMesh ref={taxiMesh} args={[shapes.taxi, paintwork, taxis.length]} frustumCulled={false} castShadow receiveShadow />
      <instancedMesh ref={lights} args={[shapes.lights, lamps, CARS]} frustumCulled={false} />
      <instancedMesh ref={beams} args={[beamShape, beam, CARS]} frustumCulled={false} />
    </>
  );
}

const walking = change(surfaceOf({ vertexColors: true, sheen: 0.1 }), 'walking', (shader) => {
  shader.uniforms.uTime = seconds;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float swing;\nattribute float pivot;\nattribute vec2 gait;\nuniform float uTime;')
    .replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nfloat stride = sin(uTime * gait.y * 4.6 + gait.x) * 0.5;\ntransformed.z += swing * stride * max(pivot - position.y, 0.0);\ntransformed.y += abs(cos(uTime * gait.y * 4.6 + gait.x)) * 0.025;',
    );
});

function Crowd({ people, robe }: { people: Walker[]; robe: boolean }) {
  const mesh = useRef<InstancedMesh>(null);
  const shape = useMemo(() => {
    const geometry = personGeometry(robe);
    const gait = people.flatMap((p, i) => [(hash(`gait/${i}`) % 628) / 100, p.speed]);
    return geometry.setAttribute('gait', new InstancedBufferAttribute(new Float32Array(gait), 2));
  }, [people, robe]);
  useLayoutEffect(() => {
    people.forEach((_, i) => tint(mesh.current, i, CLOTHES[hash(`clothes/${robe}/${i}`) % CLOTHES.length]!));
    if (mesh.current?.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, [people, robe]);
  useFrame(() => {
    people.forEach((p, i) => {
      const { at, turn } = walkerAt(p, seconds.value);
      put(mesh.current, i, at, p.ground, turn, 0.93 + (hash(`tall/${i}`) % 13) / 100);
    });
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[shape, walking, people.length]} frustumCulled={false} castShadow />;
}

function Benches({ area }: { area: Area }) {
  const mesh = useRef<InstancedMesh>(null);
  const { list, shape } = useMemo(() => ({ list: benches(area), shape: benchGeometry() }), [area]);
  useLayoutEffect(() => {
    list.forEach(({ at, turn }, i) => put(mesh.current, i, at, benchFloor(area, at), turn));
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current?.computeBoundingSphere();
  }, [area, list]);
  return <instancedMesh ref={mesh} args={[shape, wood, list.length]} castShadow receiveShadow />;
}

// Always far away, over the water, so the cheap material does.
const flying = new MeshLambertMaterial({ vertexColors: true });
flying.onBeforeCompile = (shader) => {
  shader.uniforms.uTime = seconds;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float wing;\nattribute float beat;\nuniform float uTime;')
    .replace(
      '#include <begin_vertex>',
      // Flap for a while, then glide.
      '#include <begin_vertex>\nfloat flap = smoothstep(-0.2, 0.5, sin(uTime * 0.5 + beat));\ntransformed.y += wing * wing * (0.25 + flap * sin(uTime * 9.0 + beat) * 0.9);',
    );
};

/** Gulls circling over the water near the Corniche. */
function Gulls({ area }: { area: Area }) {
  const mesh = useRef<InstancedMesh>(null);
  const { birds, shape } = useMemo(() => {
    const shore = shoreEdges(area);
    const list = Array.from({ length: shore.length ? GULLS : 0 }, (_, i) => {
      const dice = hash(`gull/${i}`);
      const { a, toSea } = shore[Math.floor(((i + 0.5) / GULLS) * shore.length)]!;
      const out = 8 + (dice % 25);
      return {
        x: a[0] + toSea[0] * out, z: a[1] + toSea[1] * out, y: 7 + ((dice >>> 6) % 14), r: 9 + ((dice >>> 12) % 16),
        way: dice % 2 ? 1 : -1, start: (dice >>> 4) % 628 / 100,
      };
    });
    const geometry = gullGeometry();
    geometry.setAttribute('beat', new InstancedBufferAttribute(new Float32Array(list.map((b) => b.start)), 1));
    return { birds: list, shape: geometry };
  }, [area]);
  useFrame(() => {
    birds.forEach((b, i) => {
      const angle = b.start + (b.way * seconds.value * 6) / b.r;
      place.position.set(b.x + Math.cos(angle) * b.r, b.y + Math.sin(seconds.value * 0.3 + b.start), b.z + Math.sin(angle) * b.r);
      place.rotation.set(0, Math.atan2(-Math.sin(angle) * b.way, Math.cos(angle) * b.way), b.way * -0.3, 'YXZ');
      place.scale.setScalar(1);
      place.updateMatrix();
      mesh.current?.setMatrixAt(i, place.matrix);
    });
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[shape, flying, birds.length]} frustumCulled={false} />;
}

function People({ area }: { area: Area }) {
  const [plain, robes] = useMemo(() => {
    const people = walkers(area, PEOPLE, parkedIn(area).map(carOutline));
    return [people.filter((_, i) => i % 5 > 1), people.filter((_, i) => i % 5 <= 1)];
  }, [area]);
  return (
    <>
      <Crowd people={plain} robe={false} />
      <Crowd people={robes} robe />
    </>
  );
}

/** Cars, people, benches and birds. Decoration only, see docs/decisions/002-decorative-detail.md. */
export function Life({ area }: { area: Area }) {
  return (
    <>
      {FEATURES.cars && !address.still && <Cars area={area} />}
      {FEATURES.people && <People area={area} />}
      <Benches area={area} />
      <Gulls area={area} />
    </>
  );
}
