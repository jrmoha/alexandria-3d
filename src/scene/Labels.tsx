import { useFrame } from '@react-three/fiber';
import { Suspense, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Color, type InstancedMesh, Object3D } from 'three';
import type { Area } from '../shared/schema.ts';
import {
  assignSlots, BOARD_HEIGHT, type Label, MAX_LABELS, nearestLabels, shopSigns, signColors, stationSign, streetLabels,
} from './labels.ts';
import { NameText } from './NameText.tsx';

const CHECK_EVERY_S = 0.25;
const EMPTY: (string | null)[] = Array.from({ length: MAX_LABELS }, () => null);

export function Labels({ area }: { area: Area }) {
  const { signs, byId, all } = useMemo(() => {
    const shops = shopSigns(area);
    const labels = [...shops, ...streetLabels(area)];
    return { signs: shops, all: labels, byId: new Map(labels.map((l) => [l.id, l])) };
  }, [area]);
  const [slots, setSlots] = useState(EMPTY);
  const wait = useRef(0);

  useFrame(({ camera }, delta) => {
    wait.current -= delta;
    if (wait.current > 0) return;
    wait.current = CHECK_EVERY_S;
    const next = assignSlots(slots, nearestLabels(all, [camera.position.x, camera.position.z]));
    // State changes only when a label enters or leaves, not on every frame.
    if (next.some((id, i) => id !== slots[i])) setSlots(next);
  });

  return (
    <>
      <Boards signs={signs} />
      <Suspense fallback={null}>
        <StationBoard area={area} />
        {slots.map((id, i) => {
          const label = id === null ? undefined : byId.get(id);
          // oxlint-disable-next-line react/no-array-index-key -- a slot is its index
          return label && <LabelText key={i} label={label} />;
        })}
      </Suspense>
    </>
  );
}

function LabelText({ label: { id, name, kind, at, turn, size, maxWidth } }: { label: Label }) {
  const flat = kind === 'street';
  // A projecting sign is read from both sides.
  const faces = kind === 'blade' ? [0, Math.PI] : [0];
  const front = kind === 'blade' ? 0.045 : 0.13;
  return (
    <group position={at} rotation-y={turn}>
      {faces.map((face) => (
        <group key={face} rotation-x={flat ? -Math.PI / 2 : 0} rotation-y={face}>
          <NameText
            name={name}
            fontSize={size}
            maxWidth={maxWidth}
            color={flat ? '#f3efe4' : signColors(id)[1]}
            position={[0, -size * 0.28, flat ? 0 : front]}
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
    <instancedMesh ref={mesh} args={[undefined, undefined, signs.length]}>
      <boxGeometry />
      <meshLambertMaterial />
    </instancedMesh>
  );
}

function StationBoard({ area }: { area: Area }) {
  const sign = useMemo(() => stationSign(area), [area]);
  if (!sign) return null;
  return (
    <group position={[sign.at[0], 0, sign.at[1]]} rotation-y={sign.turn}>
      {[-1.7, 1.7].map((x) => (
        <mesh key={x} position={[x, 1.5, 0]} castShadow>
          <boxGeometry args={[0.1, 3, 0.1]} />
          <meshLambertMaterial color="#3a3d40" />
        </mesh>
      ))}
      <mesh position-y={2.7} castShadow>
        <boxGeometry args={[4, 0.95, 0.1]} />
        <meshLambertMaterial color="#1d4f91" />
      </mesh>
      {[0, Math.PI].map((turn) => (
        <group key={turn} position-y={2.55} rotation-y={turn}>
          <NameText name={sign.name} fontSize={0.62} maxWidth={3.7} color="#ffffff" position={[0, 0, 0.07]} />
        </group>
      ))}
    </group>
  );
}
