import { useMemo } from 'react';
import { BufferGeometry, Color, Float32BufferAttribute, Mesh, Vector3 } from 'three';
import { NOISE } from '../glsl.ts';
import { change, surfaceOf } from '../materials.ts';
import { night } from '../night.ts';
import { roofed, SHELTER } from './roofed.ts';
import type { Shade } from './front.ts';
import type { Cable, Mark, MarkKind } from './wear.ts';

const KINDS: readonly MarkKind[] = ['run', 'bare', 'paint', 'dirt'];

const wearMaterial = change(surfaceOf({
  vertexColors: true, transparent: true, depthWrite: false, roughness: 0.95, sheen: 0.1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
}), 'wear', (shader) => {
  shader.uniforms.uNight = night;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
attribute vec4 mark;
attribute vec4 spot;
attribute vec2 cell;
attribute vec3 opening;
attribute vec3 roof;
flat varying vec3 vMark;
flat varying vec3 vOpening;
flat varying vec3 vRoof;
varying vec4 vSpot;
varying vec2 vCell;`)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMark = mark.xyz;\nvSpot = spot;\nvCell = cell;\nvOpening = opening;\nvRoof = roof;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
flat varying vec3 vMark;
flat varying vec3 vOpening;
flat varying vec3 vRoof;
varying vec4 vSpot;
varying vec2 vCell;
uniform float uNight;
${NOISE}
float bareness(vec2 p, vec2 size, vec2 q) {
  vec2 edge = min(p, size - p) / min(size.x, size.y);
  return smoothstep(0.0, 0.5, min(edge.x, edge.y)) * 0.6 + fxCloud(q * 3.2) * 0.8 + fxNoise(q * 17.0) * 0.15;
}`)
    .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
{
  // Meters from the lower corner, and the size.
  vec2 p = vSpot.xy;
  vec2 size = vSpot.zw;
  vec2 q = p + vMark.z * vec2(7.31, 3.17);
  float sides = smoothstep(0.0, min(0.25, size.x * 0.3), min(p.x, size.x - p.x));
  float show = 0.0;
  if (vMark.x < 0.5) {
    // Every thread of water starts at the top and ends at its own height.
    float down = (size.y - p.y) / size.y;
    // Bent, so that the threads don't stand at equal distances.
    q.x += 0.45 * fxNoise(vec2(q.x * 1.3, vMark.z));
    float reach = 0.2 + 0.85 * fxNoise(vec2(q.x * 5.0, vMark.z)) * (0.6 + 0.4 * fxNoise(vec2(q.x * 19.0, 3.0)));
    float thread = 0.35 + 0.65 * smoothstep(0.3, 0.8, fxNoise(vec2(q.x * 13.0, q.y * 0.5)));
    // Some stretches stay nearly clean, because water always takes the same way.
    float wet = 0.2 + 0.8 * smoothstep(0.3, 0.62, fxCloud(vec2(q.x * 0.9, vMark.z)));
    show = (1.0 - smoothstep(reach * 0.3, reach, down)) * thread * wet * (0.75 + 0.5 * fxCloud(q * 1.7)) * sides;
  } else if (vMark.x < 1.5) {
    // A ragged patch that keeps away from its own edges.
    float body = bareness(p, size, q);
    show = smoothstep(0.66, 0.86, body);
    // The plaster around it is thicker: it shades the upper rim, and the lower one catches light.
    float above = bareness(p + vec2(0.0, 0.035), size, q + vec2(0.0, 0.035));
    float below = bareness(p - vec2(0.0, 0.03), size, q - vec2(0.0, 0.03));
    diffuseColor.rgb *= (0.7 + 0.45 * fxCloud(q * 5.0) + 0.2 * fxNoise(q * 31.0)) * (1.0 - 0.45 * (1.0 - smoothstep(0.68, 0.8, above))) * (1.0 + 0.25 * (1.0 - smoothstep(0.68, 0.8, below)));
  } else if (vMark.x < 2.5) {
    // One coat of paint, with bits already gone near its edges.
    float edge = min(min(p.x, size.x - p.x), min(p.y, size.y - p.y));
    show = smoothstep(0.0, 0.03, edge - 0.03 * fxNoise(q * 6.0)) * (1.0 - 0.8 * smoothstep(0.62, 0.7, fxCloud(q * 1.9)));
    diffuseColor.rgb *= 0.9 + 0.2 * fxCloud(q * 0.8);
  } else {
    float high = p.y / size.y;
    // Pushed together and pulled apart along the wall, or the splashes would stand at equal distances like a comb.
    q.x = q.x * 0.55 + 1.9 * fxNoise(vec2(q.x * 0.6, vMark.z)) + 0.7 * fxNoise(vec2(q.x * 1.7, vMark.z + 5.0));
    show = pow(1.0 - high, 1.6) * (0.55 + 0.9 * fxCloud(q * vec2(1.6, 2.6))) + 0.25 * (1.0 - high) * smoothstep(0.5, 0.8, fxNoise(q * vec2(6.0, 1.2)));
  }
  // Glass stays clear.
  vec2 inCell = fract(vCell);
  float glass = step(abs(inCell.x - 0.5), vOpening.x) * step(vOpening.y, inCell.y) * step(inCell.y, vOpening.z);
  // Rain hardly reaches the wall under a balcony, and full marks in its shade would look like a black hole.
  float soot = step(vMark.x, 0.5) + step(2.5, vMark.x);
  float under = smoothstep(${(-SHELTER.side).toFixed(2)}, ${SHELTER.side.toFixed(2)}, min(p.x - vRoof.x, vRoof.y - p.x)) * smoothstep(vRoof.z - ${SHELTER.drop.toFixed(2)}, vRoof.z - ${(SHELTER.drop * 0.4).toFixed(2)}, p.y) * step(p.y, vRoof.z);
  diffuseColor.a = clamp(show, 0.0, 1.0) * vMark.y * (1.0 - glass) * (1.0 - 0.85 * soot * under);
}`);
});
/** How much of the wall a full mark hides. */
const COVER: Record<MarkKind, number> = { run: 0.72, bare: 0.8, paint: 0.92, dirt: 0.75 };

function wearMesh(marks: readonly Mark[], shades: readonly Shade[]): Mesh {
  const lists = { position: [] as number[], normal: [] as number[], color: [] as number[], mark: [] as number[], spot: [] as number[], cell: [] as number[], opening: [] as number[], roof: [] as number[] };
  const paint = new Color();
  for (const { mark: { kind, at, dir, size, strength, seed, color, cells }, from, to, roof } of roofed(marks, shades)) {
    paint.setHex(color);
    for (const [side, v] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]] as const) {
      const u = side ? to : from;
      lists.position.push(at[0] + dir[0] * size[0] * u, at[1] + size[1] * v, at[2] + dir[1] * size[0] * u);
      lists.normal.push(dir[1], 0, -dir[0]);
      lists.color.push(paint.r, paint.g, paint.b);
      lists.mark.push(KINDS.indexOf(kind), strength * COVER[kind], seed, 0);
      lists.spot.push(size[0] * u, size[1] * v, ...size);
      lists.cell.push(cells.from[0] + cells.size[0] * u, cells.from[1] + cells.size[1] * v);
      lists.opening.push(...cells.window);
      lists.roof.push(...roof);
    }
  }
  const geometry = new BufferGeometry();
  for (const [name, list] of Object.entries(lists)) geometry.setAttribute(name, new Float32BufferAttribute(list, { mark: 4, spot: 4, cell: 2 }[name] ?? 3));
  const mesh = new Mesh(geometry, wearMaterial);
  mesh.receiveShadow = true;
  return mesh;
}

const THICK = 0.009;
/** From far away a cable stays about one pixel wide, so it doesn't break into dashes. */
const PIXEL = 0.00075;
const cableMaterial = change(surfaceOf({ color: '#22211f', roughness: 0.8, sheen: 0.1 }), 'cable', (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 ring;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += ring * max(0.0, distance(cameraPosition, position) * ${PIXEL} - ${THICK});`);
});
/** Thin three-sided tubes. */
function cableMesh(cables: readonly Cable[]): Mesh {
  const position: number[] = [];
  /** Which way each corner lies from the middle of the cable. */
  const ring: number[] = [];
  const up = new Vector3(0, 1, 0);
  for (const cable of cables) {
    const points = cable.map((p) => new Vector3(...p));
    const rings = points.map((p, i) => {
      const along = points[Math.min(i + 1, points.length - 1)]!.clone().sub(points[Math.max(0, i - 1)]!).normalize();
      const side = Math.abs(along.y) > 0.9 ? new Vector3(1, 0, 0).cross(along).normalize() : up.clone().cross(along).normalize();
      const over = along.clone().cross(side);
      return [0, 1, 2].map((k) => p.clone().addScaledVector(side, THICK * Math.cos((k * Math.PI * 2) / 3)).addScaledVector(over, THICK * Math.sin((k * Math.PI * 2) / 3)));
    });
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < 3; k++) {
      const [a, b, c, d] = [rings[i - 1]![k]!, rings[i - 1]![(k + 1) % 3]!, rings[i]![(k + 1) % 3]!, rings[i]![k]!];
      for (const [p, middle] of [[a, i - 1], [b, i - 1], [c, i], [a, i - 1], [c, i], [d, i]] as const) {
        position.push(p.x, p.y, p.z);
        ring.push(...p.clone().sub(points[middle]!).divideScalar(THICK).toArray());
      }
    }
  }
  const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('ring', new Float32BufferAttribute(ring, 3));
  geometry.computeVertexNormals();
  return new Mesh(geometry, cableMaterial);
}

/** Rain marks, dirt and bare plaster in one draw call, and the cables in another. */
export function StreetWear({ marks, cables, shades }: { marks: Mark[]; cables: Cable[]; shades: Shade[] }) {
  const meshes = useMemo(() => [wearMesh(marks, shades), cableMesh(cables)], [marks, cables, shades]);
  return meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />);
}
