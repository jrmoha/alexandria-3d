import { useMemo } from 'react';
import { BoxGeometry, Color, InstancedMesh, type Material, MeshLambertMaterial, Object3D } from 'three';
import type { Box } from './details.ts';
import { grimy } from './grime.ts';

const TILE = 250;
const geometry = new BoxGeometry();
const plain = grimy(new MeshLambertMaterial());

/**
 * Many colored boxes in a few draw calls: one per map tile, so tiles out of view are skipped.
 * With `whole`, all of them in one draw call, for boxes that are spread thinly.
 */
type Props = { boxes: Box[]; material?: Material; castShadow?: boolean; whole?: boolean };

export function Boxes({ boxes, material = plain, castShadow = false, whole = false }: Props) {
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
      return { key, mesh };
    });
  }, [boxes, material, castShadow, whole]);
  return meshes.map(({ key, mesh }) => <primitive key={key} object={mesh} />);
}
