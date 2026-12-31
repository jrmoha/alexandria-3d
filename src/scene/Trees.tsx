import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  BufferGeometry, DoubleSide, InstancedBufferAttribute, type InstancedMesh, type Material, MeshDepthMaterial, MeshLambertMaterial, Object3D,
  RGBADepthPacking,
} from 'three';
import type { Area } from '../shared/schema.ts';
import { night, PALE_AT_NIGHT } from './night.ts';
import { seconds } from './skyLight.ts';
import { treeGeometry, treeKind } from './geometry/trees.ts';

/** Collapses the parts that belong to the other kind of tree. */
function keepOwnKind<T extends Material>(material: T): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = seconds;
    shader.uniforms.uNight = night;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float kind;\nattribute float treeKind;\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
// The trunk leans a little with the sea wind, and the leaves move in it.
vec2 spotOnMap = instanceMatrix[3].xz;
float bend = pow(max(0.0, transformed.y) / 7.4, 2.0);
float gust = sin(uTime * 1.1 + spotOnMap.x * 0.13 + spotOnMap.y * 0.09);
transformed.x += bend * (0.35 * sin(spotOnMap.x * 1.7) + 0.05 * gust);
transformed.z += bend * 0.3 * cos(spotOnMap.y * 2.3);
transformed.y += 0.05 * smoothstep(0.5, 2.5, length(transformed.xz)) * sin(uTime * 2.6 + transformed.x * 3.0 + spotOnMap.x);
if (abs(kind - treeKind) > 0.5) transformed = vec3(0.0);`,
      );
    // Leaves are lit the same from both sides.
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <color_fragment>', `#include <color_fragment>\n${PALE_AT_NIGHT}`).replace(
      '#include <normal_fragment_begin>',
      'float faceDirection = 1.0;\nvec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;',
    );
  };
  return material;
}
// Leaves are dull and make up most of the triangles, so the cheap material does.
const material = keepOwnKind(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
const depthMaterial = keepOwnKind(new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide }));

/** Trees are drawn in squares of this many meters, so the ones out of sight cost nothing. */
const TILE = 130;

export function Trees({ area: { trees, greens } }: { area: Area }) {
  const tiles = useMemo(() => {
    const shape = treeGeometry();
    const groups = new Map<string, Area['trees']>();
    for (const tree of trees) {
      const key = `${Math.floor(tree[0] / TILE)},${Math.floor(tree[1] / TILE)}`;
      const group = groups.get(key);
      if (group) group.push(tree);
      else groups.set(key, [tree]);
    }
    return [...groups].map(([key, list]) => {
      // All tiles share one shape. Only the kind of each tree is their own.
      const geometry = new BufferGeometry().setIndex(shape.index);
      for (const [name, attribute] of Object.entries(shape.attributes)) geometry.setAttribute(name, attribute);
      geometry.setAttribute('treeKind', new InstancedBufferAttribute(new Float32Array(list.map((t) => treeKind(t, greens))), 1));
      return { key, list, geometry };
    });
  }, [trees, greens]);
  return tiles.map(({ key, list, geometry }) => <TreeTile key={key} trees={list} geometry={geometry} />);
}

function TreeTile({ trees, geometry }: { trees: Area['trees']; geometry: BufferGeometry }) {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!mesh.current) return;
    const place = new Object3D();
    trees.forEach(([x, z], i) => {
      const vary = Math.abs(Math.sin(x * 12.9898 + z * 78.233));
      place.position.set(x, 0, z);
      place.rotation.y = vary * 40;
      place.scale.setScalar(0.85 + vary * 0.4);
      place.updateMatrix();
      mesh.current!.setMatrixAt(i, place.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [trees]);

  return (
    <instancedMesh ref={mesh} args={[geometry, material, trees.length]} customDepthMaterial={depthMaterial} castShadow />
  );
}
