import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  type BufferGeometry, CylinderGeometry, DoubleSide, type InstancedMesh, MeshLambertMaterial, Object3D, SphereGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Area } from '../shared/schema.ts';
import { Boxes } from './Boxes.tsx';
import { awnings, facadeBoxes, type RoofItem, roofItems, seaWall } from './details.ts';
import { flatGeometry, ribbon } from './geometry/flat.ts';
import { groundMaterial } from './groundMaterial.ts';
import { shopSigns, streetLabels } from './labels.ts';
import { roadPaint, sidewalks } from './pavement.ts';
import type { Pt } from '../shared/geometry.ts';

const legs = [[-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [-0.4, 0.4]].map(([x = 0, z = 0]) =>
  new CylinderGeometry(0.04, 0.04, 0.7, 4).translate(x, 0.35, z));
const tank = mergeGeometries([new CylinderGeometry(0.62, 0.62, 1.4, 12).translate(0, 1.4, 0), ...legs]);
const tankMaterial = new MeshLambertMaterial({ color: '#b9c0c2' });
const dish = mergeGeometries([
  new SphereGeometry(0.75, 10, 4, 0, Math.PI * 2, 0, 0.9).translate(0, -0.6, 0).rotateX(-2.2).translate(0, 1, 0),
  new CylinderGeometry(0.03, 0.03, 1, 4).translate(0, 0.5, 0),
]);
const dishMaterial = new MeshLambertMaterial({ color: '#d9d8d2', side: DoubleSide });
const paving = groundMaterial('#b9ae99', 'paving');
const paintMaterial = new MeshLambertMaterial({ color: '#d8d5c8' });

function RoofItems({ items, geometry, material }: { items: RoofItem[]; geometry: BufferGeometry; material: MeshLambertMaterial }) {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const place = new Object3D();
    items.forEach(({ at, turn, scale }, i) => {
      place.position.set(...at);
      place.rotation.y = turn;
      place.scale.setScalar(scale);
      place.updateMatrix();
      mesh.current?.setMatrixAt(i, place.matrix);
    });
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current?.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={mesh} args={[geometry, material, items.length]} />;
}

/** Decoration that is not in OSM. See docs/decisions/002-decorative-detail.md. */
export function Details({ area }: { area: Area }) {
  const { boxes, tanks, dishes, slabs, paint } = useMemo(() => {
    const roof = roofItems(area.buildings);
    const walk = sidewalks(area);
    const flat = roadPaint(area, streetLabels(area)).flatMap(({ at, dir, length, width }): Pt[] =>
      ribbon([-0.5, 0.5].map((k): Pt => [at[0] + dir[0] * length * k, at[1] + dir[1] * length * k]), width));
    return {
      boxes: [
        ...area.buildings.flatMap((b) => facadeBoxes(b, area.buildings.filter((o) => o !== b))),
        ...roof.rooms, ...awnings(shopSigns(area)), ...seaWall(area), ...walk.curbs,
      ],
      tanks: roof.tanks,
      dishes: roof.dishes,
      slabs: walk.slabs,
      paint: flatGeometry(flat),
    };
  }, [area]);
  return (
    <>
      <Boxes boxes={boxes} castShadow />
      <Boxes boxes={slabs} material={paving} />
      <RoofItems items={tanks} geometry={tank} material={tankMaterial} />
      <RoofItems items={dishes} geometry={dish} material={dishMaterial} />
      <mesh geometry={paint} position-y={0.115} material={paintMaterial} receiveShadow />
    </>
  );
}
