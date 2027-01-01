import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { BoxGeometry, BufferGeometry, Color, InstancedBufferAttribute, InstancedMesh, type Material, Object3D } from 'three';
import type { Box } from './details.ts';
import { GRIME_AT, grimy } from './grime.ts';
import { HIGH } from './Near.tsx';
import { NOISE, WORN_CONCRETE, WORN_PAINT, WORN_SIGN } from './glsl.ts';
import { change, mirroring, surfaceOf } from './materials.ts';
import { night } from './night.ts';

const TILE = 250;
const shape = new BoxGeometry();
const WORN = { none: 0, paint: 1, cloth: 2, curtains: -1, concrete: 3, edge: 4, sign: 5, ink: 6 } as const;
const plain = change(mirroring(grimy(surfaceOf()), 'attribute'), 'worn', (shader) => {
  shader.uniforms.uNight = night;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float worn;\nflat varying float vWorn;\nflat varying float vHeight;\nvarying float vOut;\nvarying float vAlong;\nflat varying vec2 vWay;\nvarying vec4 vBoard;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorn = worn;\nvWay = normalize(instanceMatrix[0].xz);\n// Where on the front of the box, from its middle in parts of its size, and that size.\nvBoard = vec4(position.xy, length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));\nvHeight = instanceMatrix[3].y;\nvOut = position.z + 0.5;\n// Along the box and around its corners, so nothing gets stretched on a narrow side.\nvAlong = position.x * length(instanceMatrix[0].xyz) + position.z * length(instanceMatrix[2].xyz) + instanceMatrix[3].x - instanceMatrix[3].z;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nflat varying float vWorn;\nflat varying float vHeight;\nvarying float vOut;\nvarying float vAlong;\nflat varying vec2 vWay;\nvarying vec4 vBoard;\n${NOISE}\n${WORN_PAINT}\n${WORN_CONCRETE}\n${WORN_SIGN}
// The tops of the roof, of the beams below it, and of the columns below those.
float rainFrom(float middle) { return middle > 3.6 ? 3.93 : middle > 3.0 ? 3.62 : 3.38; }`)
    .replace(GRIME_AT, `(vWorn > 2.5 && vWorn < 4.5 && abs(facing.y) > 0.5 ? vWhere.xz : ${GRIME_AT})`)
    .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
vec3 facing = normalize(cross(dFdx(vWhere), dFdy(vWhere)));
if (vWorn > 4.5) {
  diffuseColor.rgb = wornSign(diffuseColor.rgb, vec2(dot(vWhere.xz, vWay), vWhere.y), vBoard, vWorn < 5.5);
} else if (vWorn > 3.5) {
  diffuseColor.rgb = wornEdge(diffuseColor.rgb, vWhere, facing, vWay);
} else if (vWorn > 2.5) {
  diffuseColor.rgb = wornConcrete(diffuseColor.rgb, vWhere, facing, vWay, 0.0, rainFrom(vHeight), -1.0);
} else if (vWorn > 1.5) {
  // Bleached by the sun, with rings where water stood and dirt that ran down to the front edge.
  float grey = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, vec3(grey), 0.35) * 1.1 + 0.025, 0.4 + 0.5 * fxCloud(vWhere.xz * 1.3));
  diffuseColor.rgb *= 1.0 - 0.42 * smoothstep(0.48, 0.76, fxCloud(vWhere.xz * 2.4 + 11.0));
  diffuseColor.rgb *= 1.0 - 0.4 * smoothstep(0.45, 1.05, vOut + 0.35 * fxNoise(vec2(vAlong * 7.0, 3.0)));
} else if (vWorn > 0.5) {
  diffuseColor.rgb = wornPaint(diffuseColor.rgb, vec2(vAlong, vWhere.y), vWhere.y);
}`)
    .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
if (vWorn < -0.5) {
  // Curtains behind the glass of a closed-in balcony catch a little light from the street.
  float folds = 0.7 + 0.3 * sin(vAlong * 21.0 + 2.0 * sin(vAlong * 5.0)) * (1.0 - smoothstep(0.06, 0.15, fwidth(vAlong)));
  float drawn = smoothstep(0.26, 0.31, fxNoise(vec2(vAlong * 0.9, vHeight * 7.0)));
  totalEmissiveRadiance += vec3(1.0, 0.8, 0.56) * mix(0.004, 0.017 * folds, drawn) * uNight;
}`);
});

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
      // All tiles share one box. Only which of them are glass is their own.
      const geometry = new BufferGeometry().setIndex(shape.index);
      for (const [name, attribute] of Object.entries(shape.attributes)) geometry.setAttribute(name, attribute);
      geometry.setAttribute('glass', new InstancedBufferAttribute(new Float32Array(list.map((box) => (box.glass ? 1 : 0))), 1));
      geometry.setAttribute('worn', new InstancedBufferAttribute(new Float32Array(list.map((box) => WORN[box.worn ?? 'none'])), 1));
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
  // Frees the places and colors of the boxes. The box itself is shared.
  useEffect(() => () => meshes.forEach(({ mesh }) => mesh.dispose()), [meshes]);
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
