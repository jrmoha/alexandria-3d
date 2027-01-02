import { useFrame } from '@react-three/fiber';
import { Suspense, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BoxGeometry, Color, InstancedBufferAttribute, type InstancedMesh, Object3D } from 'three';
import type { Area } from '../shared/schema.ts';
import {
  assignSlots, BOARD_HEIGHT, type Label, MAX_LABELS, nearestLabels, placeOf, plates, signColors, stationSign, streetLabels,
} from './labels.ts';
import { NOISE, WORN_PAINT } from './glsl.ts';
import { REAL_SHOPS } from './shops/real.ts';
import { PLATE } from './shops/slatted.ts';
import { NameText } from './NameText.tsx';
import { useClock } from '../state/clock.ts';
import { skyAt } from './sun.ts';
import { colorAt, facesOf, inFront, PrintedNames } from './PrintedNames.tsx';
import { change, surfaceOf } from './materials.ts';
import { night } from './night.ts';

/** Pale boards that are lit shine evenly, like a box with tubes inside. Dark ones get light from small lamps along their top. */
const signMaterial = change(surfaceOf({ roughness: 0.6, sheen: 0.08 }), 'sign', (shader) => {
  shader.uniforms.uNight = night;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float lit;\nvarying float vLit;\nvarying float vHalf;\nvarying vec2 vBoard;\nvarying vec2 vAcross;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAcross = vec2(position.x * length(instanceMatrix[0].xyz) + instanceMatrix[3].x - instanceMatrix[3].z, position.y * length(instanceMatrix[1].xyz) + instanceMatrix[3].y);\nvHalf = 0.5 * length(instanceMatrix[0].xyz);\nvLit = lit;\nvBoard = vec2(position.x * length(instanceMatrix[0].xyz), position.y + 0.5);');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nuniform float uNight;\nvarying float vLit;\nvarying float vHalf;\nvarying vec2 vBoard;\nvarying vec2 vAcross;\n${NOISE}\n${WORN_PAINT}`)
    // Less than on the front around it, so the name stays easy to read.
    .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, wornPaint(diffuseColor.rgb, vAcross, 9.0), 0.55);')
    .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
if (vLit > 0.5) {
  float pale = smoothstep(0.25, 0.5, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
  vec2 lamp = vec2(fract(vBoard.x / 0.9) - 0.5, 1.0 - vBoard.y) * vec2(1.6, 0.9);
  float beam = 0.1 + 0.5 * exp(-dot(lamp, lamp) * 3.5);
  // The tubes end before the edges do.
  vec2 tube = vec2(max(0.0, abs(vBoard.x) - vHalf + 0.5) * 1.6, (vBoard.y - 0.5) * 1.5);
  vec3 shine = mix((diffuseColor.rgb + 0.01) * vec3(1.0, 0.86, 0.66) * beam, diffuseColor.rgb * vec3(1.0, 0.88, 0.68) * (0.3 + 0.45 * exp(-dot(tube, tube) * 2.2)), pale) * uNight;
  // Pale letters need a board that stays darker than they are.
  float glare = dot(shine, vec3(0.2126, 0.7152, 0.0722));
  totalEmissiveRadiance += shine * (vLit < 0.75 ? min(1.0, 0.07 / max(glare, 0.001)) : 1.0);
} else {
  // A pale board catches the light of the street, so its dark letters stay readable.
  float pale = smoothstep(0.12, 0.35, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.8, 0.55) * 0.1 * pale * uNight;
}`);
});
const postMaterial = surfaceOf({ color: '#3a3d40', roughness: 0.5 });
const boardMaterial = surfaceOf({ color: '#1d4f91', roughness: 0.5 });

const CHECK_EVERY_S = 0.25;
const EMPTY: (string | null)[] = Array.from({ length: MAX_LABELS }, () => null);

export function Labels({ area, signs: shops, lit }: { area: Area; signs: Label[]; lit: ReadonlySet<string> }) {
  const { byId, all, signs } = useMemo(() => {
    const boards = plates(shops);
    const labels = [...boards, ...streetLabels(area)];
    return { all: labels, signs: boards.filter((b) => !REAL_SHOPS.get(b.id)?.painted), byId: new Map(labels.map((l) => [l.id, l])) };
  }, [area, shops]);
  const [slots, setSlots] = useState(EMPTY);
  /** Names whose sharp letters are on screen. Until then the printed name stays, so nothing blinks. */
  const [shown, setShown] = useState<ReadonlySet<string>>(new Set());
  const wait = useRef(0);

  useFrame(({ camera }, delta) => {
    wait.current -= delta;
    if (wait.current > 0) return;
    wait.current = CHECK_EVERY_S;
    const next = assignSlots(slots, nearestLabels(all, [camera.position.x, camera.position.z]));
    // State changes only when a label enters or leaves, not on every frame.
    if (!next.some((id, i) => id !== slots[i])) return;
    setSlots(next);
    setShown((ids) => new Set([...ids].filter((id) => next.includes(id))));
  });
  const show = useCallback((id: string) => setShown((ids) => (ids.has(id) ? ids : new Set([...ids, id]))), []);

  return (
    <>
      <Boards signs={signs} lit={lit} />
      <PrintedNames labels={all} sharp={shown} />
      <Suspense fallback={null}>
        <StationBoard area={area} />
        {slots.map((id, i) => {
          const label = id === null ? undefined : byId.get(id);
          // oxlint-disable-next-line react/no-array-index-key -- a slot is its index
          return label && <LabelText key={i} label={label} onShown={show} />;
        })}
      </Suspense>
    </>
  );
}

function LabelText({ label, onShown }: { label: Label; onShown: (id: string) => void }) {
  const { id, name, kind, at, turn, size, maxWidth } = label;
  const dark = useClock((s) => skyAt(s.hour).night);
  return (
    <group position={at} rotation-y={turn}>
      {facesOf(label).map((face) => (
        <group key={face} rotation-x={kind === 'street' ? -Math.PI / 2 : 0} rotation-y={face}>
          <NameText
            name={name}
            fontSize={size}
            maxWidth={maxWidth}
            color={colorAt(label, dark)}
            position={[0, -size * 0.28, inFront(label)]}
            onShown={() => onShown(id)}
          />
        </group>
      ))}
    </group>
  );
}

const isPale = (hex: string) => new Color(hex).getHSL({ h: 0, s: 0, l: 0 }).l > 0.5;

/** The boards behind all shop signs, in one draw call. */
function Boards({ signs, lit }: { signs: Label[]; lit: ReadonlySet<string> }) {
  const box = useMemo(() => new BoxGeometry().setAttribute('lit', new InstancedBufferAttribute(Float32Array.from(signs, (s) => (lit.has(placeOf(s.id)) ? (isPale(signColors(s.id)[1]) ? 0.6 : 1) : 0)), 1)), [signs, lit]);
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!mesh.current) return;
    const place = new Object3D();
    const color = new Color();
    signs.forEach((s, i) => {
      place.position.set(...s.at);
      place.rotation.y = s.turn;
      place.scale.set(s.maxWidth + 0.25, s.kind === 'blade' ? 0.56 : s.id === placeOf(s.id) ? BOARD_HEIGHT : PLATE.high, s.kind === 'blade' ? 0.07 : 0.24);
      place.updateMatrix();
      mesh.current!.setMatrixAt(i, place.matrix);
      mesh.current!.setColorAt(i, color.set(signColors(s.id)[0]));
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [signs]);
  return (
    <instancedMesh ref={mesh} args={[box, signMaterial, signs.length]} />
  );
}

function StationBoard({ area }: { area: Area }) {
  const sign = useMemo(() => stationSign(area), [area]);
  if (!sign) return null;
  return (
    <group position={[sign.at[0], 0, sign.at[1]]} rotation-y={sign.turn}>
      {[-1.7, 1.7].map((x) => (
        <mesh key={x} position={[x, 1.5, 0]} material={postMaterial} castShadow>
          <boxGeometry args={[0.1, 3, 0.1]} />
        </mesh>
      ))}
      <mesh position-y={2.7} material={boardMaterial} castShadow>
        <boxGeometry args={[4, 0.95, 0.1]} />
      </mesh>
      {[0, Math.PI].map((turn) => (
        <group key={turn} position-y={2.55} rotation-y={turn}>
          <NameText name={sign.name} fontSize={0.62} maxWidth={3.7} color="#ffffff" position={[0, 0, 0.07]} />
        </group>
      ))}
    </group>
  );
}
