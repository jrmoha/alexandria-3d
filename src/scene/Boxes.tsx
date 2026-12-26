import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { BoxGeometry, Color, InstancedMesh, type Material, MeshLambertMaterial, Object3D } from 'three';
import type { Box } from './details.ts';
import { grimy } from './grime.ts';
import { HIGH } from './Near.tsx';

const TILE = 250;
const geometry = new BoxGeometry();
const plain = grimy(new MeshLambertMaterial());

/**
 * Many colored boxes in a few draw calls: one per map tile, so tiles out of view are skipped.
 * With `whole`, all of them in one draw call, for boxes that are spread thinly.
 * With `reach`, tiles farther away than this are skipped, for boxes too small to see from there.
 */
type Props = { boxes: Box[]; material?: Material; castShadow?: boolean; whole?: boolean; reach?: number };

export function Boxes({ boxes, material = plain, castShadow = false, whole = false, reach = Infinity }: Props) {
  const meshes = useMemo(() => {
    const tiles = new Map<string, Box[]>();
    for (const box of boxes) {
      const key = whole ? 'all' : `${Math.floor(box.at[0] / TILE)},${Math.floor(box.at[2] / TILE)}`;
      const tile = tiles.get(key);
      if (tile) tile.push(box);
      else tiles.set(key, [box]);
    }
    const place = new Object3D();
    place.rotation.order = 'YXZ';
    const color = new Color();
    return [...tiles].map(([key, list]) => {
      const mesh = new InstancedMesh(geometry, material, list.length);
      list.forEach((box, i) => {
        place.position.set(...box.at);
        place.rotation.set(box.tilt ?? 0, box.turn, 0);
        place.scale.set(...box.size);
        place.updateMatrix();
        mesh.setMatrixAt(i, place.matrix);
        mesh.setColorAt(i, color.setHex(box.color));
      });
      mesh.computeBoundingSphere();
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      const [i = 0, j = 0] = whole ? [] : key.split(',').map(Number);
      return { key, mesh, x: (i + 0.5) * TILE, z: (j + 0.5) * TILE };
    });
  }, [boxes, material, castShadow, whole]);
  const shown = useRef<(InstancedMesh | null)[]>([]);
  const wait = useRef(0);
  useFrame(({ camera: { position } }, delta) => {
    wait.current -= delta;
    if (reach === Infinity || wait.current > 0) return;
    wait.current = 0.25;
    for (const [i, { x, z }] of meshes.entries()) {
      const away = Math.hypot(Math.max(0, Math.abs(position.x - x) - TILE / 2), Math.max(0, Math.abs(position.z - z) - TILE / 2));
      const mesh = shown.current[i];
      if (mesh) mesh.visible = position.y > HIGH || away < reach;
    }
  });
  return meshes.map(({ key, mesh }, i) => (
    <primitive
      key={key}
      object={mesh}
      ref={(object: InstancedMesh | null) => {
        shown.current[i] = object;
      }}
    />
  ));
}
