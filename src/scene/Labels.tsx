import { useFrame } from '@react-three/fiber';
import { Suspense, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Color, type InstancedMesh, Object3D } from 'three';
import type { Area } from '../shared/schema.ts';
import {
  assignSlots, BOARD_HEIGHT, type Label, MAX_LABELS, nearestLabels, signColors, stationSign, streetLabels,
} from './labels.ts';
import { NameText } from './NameText.tsx';
import { useClock } from '../state/clock.ts';
import { skyAt } from './sun.ts';
import { colorAt, facesOf, inFront, PrintedNames } from './PrintedNames.tsx';
import { surfaceOf } from './materials.ts';

const signMaterial = surfaceOf({ roughness: 0.6, sheen: 0.08 });
const postMaterial = surfaceOf({ color: '#3a3d40', roughness: 0.5 });
const boardMaterial = surfaceOf({ color: '#1d4f91', roughness: 0.5 });

const CHECK_EVERY_S = 0.25;
const EMPTY: (string | null)[] = Array.from({ length: MAX_LABELS }, () => null);

export function Labels({ area, signs }: { area: Area; signs: Label[] }) {
  const { byId, all } = useMemo(() => {
    const labels = [...signs, ...streetLabels(area)];
    return { all: labels, byId: new Map(labels.map((l) => [l.id, l])) };
  }, [area, signs]);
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
      <Boards signs={signs} />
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

/** The boards behind all shop signs, in one draw call. */
function Boards({ signs }: { signs: Label[] }) {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!mesh.current) return;
    const place = new Object3D();
    const color = new Color();
    signs.forEach((s, i) => {
      place.position.set(...s.at);
      place.rotation.y = s.turn;
      place.scale.set(s.maxWidth + 0.25, s.kind === 'blade' ? 0.56 : BOARD_HEIGHT, s.kind === 'blade' ? 0.07 : 0.24);
      place.updateMatrix();
      mesh.current!.setMatrixAt(i, place.matrix);
      mesh.current!.setColorAt(i, color.set(signColors(s.id)[0]));
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [signs]);
  return (
    <instancedMesh ref={mesh} args={[undefined, signMaterial, signs.length]}>
      <boxGeometry />
    </instancedMesh>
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
