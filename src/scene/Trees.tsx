import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  InstancedBufferAttribute, type InstancedMesh, type Material, MeshDepthMaterial, MeshLambertMaterial, Object3D,
  RGBADepthPacking,
} from 'three';
import type { Area } from '../shared/schema.ts';
import { treeGeometry, treeKind } from './geometry/trees.ts';

/** Collapses the parts that belong to the other kind of tree. */
function keepOwnKind<T extends Material>(material: T): T {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float kind;\nattribute float treeKind;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nif (abs(kind - treeKind) > 0.5) transformed = vec3(0.0);',
      );
  };
  return material;
}
const material = keepOwnKind(new MeshLambertMaterial({ vertexColors: true, flatShading: true }));
const depthMaterial = keepOwnKind(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }));

export function Trees({ area: { trees, greens } }: { area: Area }) {
  const mesh = useRef<InstancedMesh>(null);
  const geometry = useMemo(() => {
    const shape = treeGeometry();
    shape.setAttribute('treeKind', new InstancedBufferAttribute(new Float32Array(trees.map((t) => treeKind(t, greens))), 1));
    return shape;
  }, [trees, greens]);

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

  if (!trees.length) return null;
  return (
    <instancedMesh ref={mesh} args={[geometry, material, trees.length]} customDepthMaterial={depthMaterial} castShadow />
  );
}
