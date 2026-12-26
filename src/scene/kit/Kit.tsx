import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Color, type Group, InstancedMesh, Object3D } from 'three';
import type { Part } from './front.ts';
import { type PartKind, PARTS } from './parts.ts';

const TILE = 62.5;
/** Farther than this, the painted windows on the walls do the job. */
const REACH = 85;
/** The smallest parts disappear sooner. */
const REACH_SMALL = 45;

/** The small parts, in one draw call per kind and map tile. Only nearby tiles are drawn. */
export function Kit({ parts }: { parts: Part[] }) {
  const tiles = useMemo(() => {
    const groups = new Map<string, Map<PartKind, Part[]>>();
    for (const part of parts) {
      const key = `${Math.floor(part.at[0] / TILE)},${Math.floor(part.at[2] / TILE)}`;
      const kinds = groups.get(key) ?? new Map<PartKind, Part[]>();
      groups.set(key, kinds);
      const list = kinds.get(part.kind);
      if (list) list.push(part);
      else kinds.set(part.kind, [part]);
    }
    const place = new Object3D();
    const color = new Color();
    return [...groups].map(([key, kinds]) => {
      const [tx = 0, tz = 0] = key.split(',').map(Number);
      const meshes = [...kinds].map(([kind, list]) => {
        const { geometry, material } = PARTS[kind];
        const mesh = new InstancedMesh(geometry, material, list.length);
        list.forEach((part, i) => {
          place.position.set(...part.at);
          place.rotation.y = part.turn;
          place.scale.set(...part.scale);
          place.updateMatrix();
          mesh.setMatrixAt(i, place.matrix);
          mesh.setColorAt(i, color.setHex(part.color));
        });
        mesh.computeBoundingSphere();
        mesh.receiveShadow = true;
        return mesh;
      });
      return { key, x: (tx + 0.5) * TILE, z: (tz + 0.5) * TILE, meshes };
    });
  }, [parts]);

  const groups = useRef<(Group | null)[]>([]);
  const small = useRef<(Group | null)[]>([]);
  const wait = useRef(0);
  useFrame(({ camera }, delta) => {
    wait.current -= delta;
    if (wait.current > 0) return;
    wait.current = 0.2;
    for (const [i, { x, z }] of tiles.entries()) {
      const dx = Math.max(0, Math.abs(camera.position.x - x) - TILE / 2);
      const dz = Math.max(0, Math.abs(camera.position.z - z) - TILE / 2);
      const away = Math.hypot(dx, dz, Math.max(0, camera.position.y - 60));
      const [group, tiny] = [groups.current[i], small.current[i]];
      if (group) group.visible = away < REACH;
      if (tiny) tiny.visible = away < REACH_SMALL;
    }
  });
  return tiles.map(({ key, meshes }, i) => (
    <group
      key={key}
      visible={false}
      ref={(group) => {
        groups.current[i] = group;
      }}
    >
      {meshes.filter((m) => m.geometry !== PARTS.bracket.geometry).map((mesh) => <primitive key={mesh.uuid} object={mesh} />)}
      <group
        ref={(group) => {
          small.current[i] = group;
        }}
      >
        {meshes.filter((m) => m.geometry === PARTS.bracket.geometry).map((mesh) => <primitive key={mesh.uuid} object={mesh} />)}
      </group>
    </group>
  ));
}
