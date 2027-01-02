import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, type InstancedMesh, LineBasicMaterial, MeshLambertMaterial, Object3D, SphereGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Area } from '../shared/schema.ts';
import { Boxes } from './Boxes.tsx';
import { awnings, type RoofItem, roofItems, seaSteps, seaWall } from './details.ts';
import { disc, flatGeometry, ribbon } from './geometry/flat.ts';
import type { Dressed } from './geometry/buildings.ts';
import { groundMaterial } from './groundMaterial.ts';
import { buildFront } from './kit/front.ts';
import { Kit } from './kit/Kit.tsx';
import { StreetKit } from './kit/StreetKit.tsx';
import { StreetWear } from './kit/StreetWear.tsx';
import { streetDirt } from './kit/wear.ts';
import { WallShade } from './ContactShade.tsx';
import { mayHaveAwning } from './shops/kinds.ts';
import type { Shopfronts } from './shops/plan.ts';
import { GATE, HALL_FRONT, passageBlock } from './operaPlace.ts';
import { AVERINO, MUSEUM, SINIGALLIA } from './eastPlace.ts';
import { hasOwnShape } from './worshipPlace.ts';
import { type Label, streetLabels } from './labels.ts';
import { landmarkDetails, withoutLoose } from './landmarks.ts';
import { cables } from './cables.ts';
import { station } from './station.ts';
import { Statue } from './Statue.tsx';
import { manholes, roadPaint } from './pavement.ts';
import { onCrossing } from './trianonPlace.ts';
import { edgeLines } from './edgeLines.ts';
import { sidewalks } from './sidewalks.ts';
import { change, surfaceOf } from './materials.ts';
import { slabGeometry } from './geometry/slabs.ts';
import type { Pt } from '../shared/geometry.ts';

/** Grand buildings without water tanks and dishes on the roof. */
const BARE_ROOFS: ReadonlySet<string> = new Set([HALL_FRONT, MUSEUM, SINIGALLIA, AVERINO]);
const legs = [[-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [-0.4, 0.4]].map(([x = 0, z = 0]) =>
  new CylinderGeometry(0.04, 0.04, 0.7, 4).translate(x, 0.35, z));
const tank = mergeGeometries([new CylinderGeometry(0.62, 0.62, 1.4, 12).translate(0, 1.4, 0), ...legs]);
// Small and high up on the roofs, so the cheap material does.
const tankMaterial = new MeshLambertMaterial({});
const dish = mergeGeometries([
  new SphereGeometry(0.75, 10, 4, 0, Math.PI * 2, 0, 0.9).translate(0, -0.6, 0).rotateX(-2.2).translate(0, 1, 0),
  new CylinderGeometry(0.03, 0.03, 1, 4).translate(0, 0.5, 0),
]);
const dishMaterial = new MeshLambertMaterial({ side: DoubleSide });
const paving = groundMaterial('#d2c8b4', 'striped');
const wireMaterial = new LineBasicMaterial({ color: '#2a2a2a', transparent: true, opacity: 0.75 });
const fillMaterial = groundMaterial('#c4b8a0', 'paving');
const LID = { r: 0.36, frame: 0.44 } as const;
/** Round iron covers with a rim, raised studs and two holes to lift them by, in a frame of concrete. */
const lidMaterial = change(surfaceOf({ color: '#55585c', roughness: 0.6, metalness: 0.2, sheen: 0.15, transparent: true, depthWrite: false }), 'lid', (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec2 inLid;\nvarying vec2 vLid;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLid = inLid;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vLid;')
    .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
{
  float r = length(vLid);
  float px = fwidth(r);
  float frame = smoothstep(${LID.r} - px, ${LID.r} + px, r);
  // The gap around the lid, and the groove inside its rim. Where a pixel is wider than a line, the line only darkens it by its own share.
  float gap = (1.0 - smoothstep(0.008, 0.008 + px, abs(r - ${LID.r}))) * min(1.0, 0.016 / px);
  float groove = (1.0 - smoothstep(0.006, 0.006 + px, abs(r - ${(LID.r - 0.055).toFixed(3)}))) * min(1.0, 0.012 / px);
  // Studs every 6 cm, turned a little so that they don't line up with the street. They fade out where they get smaller than a pixel.
  vec2 at = mat2(0.94, 0.34, -0.34, 0.94) * vLid / 0.06;
  float stud = smoothstep(0.36, 0.26, max(abs(fract(at.x) - 0.5), abs(fract(at.y) - 0.5))) * step(r, ${(LID.r - 0.07).toFixed(3)});
  float seen = 1.0 - smoothstep(0.25, 0.6, max(fwidth(at.x), fwidth(at.y)));
  float holes = (1.0 - smoothstep(0.022, 0.022 + px, length(vec2(abs(vLid.x) - 0.2, vLid.y)))) * min(1.0, 0.0019 / (px * px));
  diffuseColor.rgb *= mix(0.85, 0.6 + 0.65 * stud, seen);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.23, 0.21), frame);
  diffuseColor.rgb *= 1.0 - 0.75 * max(max(gap, holes), groove * 0.6);
  // Too far to see the lid's own lines it would be a dark spot, so it fades into the road, whatever color that has.
  diffuseColor.a *= 1.0 - smoothstep(0.024, 0.038, min(length(dFdx(vLid)), length(dFdy(vLid))));
}`)
});
function lids(at: readonly Pt[]) {
  const corners = at.map((p) => disc(p, LID.frame, 24));
  const geometry = flatGeometry(corners.flat());
  // One lies on top of the paint, see trianonPlace.ts.
  corners.flatMap((c, i) => c.map(() => onCrossing(at[i]!))).forEach((over, i) => over && geometry.getAttribute('position').setY(i, 0.006));
  return geometry.setAttribute('inLid', new Float32BufferAttribute(corners.flatMap((c, i) => c.flatMap(([x, z]) => [x - at[i]![0], z - at[i]![1]])), 2));
}
const WHITE = '#d8d5c8';
const paintMaterial = surfaceOf({ vertexColors: true, roughness: 0.7 });

const wireGeometry = (points: [number, number, number][]) =>
  new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points.flat(), 3));

function RoofItems({ items, geometry, material }: { items: RoofItem[]; geometry: BufferGeometry; material: MeshLambertMaterial }) {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const place = new Object3D();
    const paint = new Color();
    items.forEach(({ at, turn, scale, color }, i) => {
      place.position.set(...at);
      place.rotation.y = turn;
      place.scale.setScalar(scale);
      place.updateMatrix();
      mesh.current?.setMatrixAt(i, place.matrix);
      mesh.current?.setColorAt(i, paint.setHex(color));
    });
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current?.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={mesh} args={[geometry, material, items.length]} castShadow />;
}

/** Decoration that is not in OSM. See docs/decisions/002-decorative-detail.md. */
type Props = { area: Area; dressed: Dressed[]; signs: Label[]; fronts: Shopfronts };

export function Details({ area, dressed, signs, fronts: shopfronts }: Props) {
  const { parts, pieces, marks, hanging, shades, boxes, rooms, tanks, dishes, slabs, fills, paint, iron, wires } = useMemo(() => {
    const roof = roofItems(dressed.map((d) => d.building).filter((b) => !hasOwnShape(b.id) && !BARE_ROOFS.has(b.id)));
    const around = [...area.buildings, ...area.buildings.filter((b) => b.id === GATE).map(passageBlock)];
    const built = dressed.map((d) => withoutLoose(d.building, buildFront(d.building, d.facade, around.filter((o) => o.id !== d.building.id), shopfronts.tall, shopfronts.bare)));
    const fronts = dressed.flatMap((d, i) => [built[i]!, landmarkDetails(d.building, d.facade)]);
    const walk = sidewalks(area);
    const stop = station(area);
    const shaded = new Set(area.places.filter(mayHaveAwning).map((p) => p.id));
    const lines = [...roadPaint(area, streetLabels(area)), ...edgeLines(area)].map(({ at, dir, length, width, color = WHITE }) =>
      ({ color, corners: ribbon([-0.5, 0.5].map((k): Pt => [at[0] + dir[0] * length * k, at[1] + dir[1] * length * k]), width) }));
    return {
      parts: fronts.flatMap((f) => f.parts),
      pieces: [...built.flatMap((f) => f.pieces), ...shopfronts.pieces],
      marks: [...built.flatMap((f) => f.marks), ...streetDirt(dressed, shopfronts.boxes, shopfronts.pieces)],
      hanging: built.flatMap((f) => f.cables),
      shades: fronts.flatMap((f) => f.shades),
      boxes: [
        ...fronts.flatMap((f) => f.boxes), ...built.flatMap((f) => f.plates),
        ...shopfronts.boxes, ...awnings(signs.filter((s) => shaded.has(s.id))),
        ...seaWall(area), ...seaSteps(area), ...walk.curbs, ...stop.boxes,
      ],
      rooms: [...roof.rooms, ...roof.lofts],
      tanks: roof.tanks,
      dishes: roof.dishes,
      slabs: slabGeometry(walk.slabs),
      fills: slabGeometry(walk.fills),
      iron: lids(manholes(area)),
      paint: flatGeometry(lines.flatMap((l) => l.corners)).setAttribute('color', new Float32BufferAttribute(lines.flatMap(({ color, corners }) => {
        const rgb = new Color(color).toArray();
        return corners.flatMap(() => rgb);
      }), 3)),
      wires: wireGeometry([...cables(area), ...stop.wires]),
    };
  }, [area, dressed, signs, shopfronts]);
  return (
    <>
      <Kit parts={parts} />
      <StreetKit pieces={pieces} />
      <StreetWear marks={marks} cables={hanging} shades={shades} />
      <WallShade shades={shades} />
      <Boxes boxes={boxes} castShadow reach={260} />
      <Boxes boxes={rooms} castShadow whole />
      <mesh geometry={slabs} material={paving} receiveShadow />
      <mesh geometry={fills} material={fillMaterial} receiveShadow />
      {/* Before the light of lamps and shops, which is see-through as well. Otherwise a cover would hide that light from some sides. */}
      <mesh geometry={iron} position-y={0.112} material={lidMaterial} renderOrder={-1} receiveShadow />
      <RoofItems items={tanks} geometry={tank} material={tankMaterial} />
      <RoofItems items={dishes} geometry={dish} material={dishMaterial} />
      <lineSegments geometry={wires} material={wireMaterial} />
      <Statue area={area} />
      <mesh geometry={paint} position-y={0.115} material={paintMaterial} receiveShadow />
    </>
  );
}
