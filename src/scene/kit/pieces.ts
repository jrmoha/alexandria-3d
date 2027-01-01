import { BatchedMesh, Box2, BufferAttribute, BufferGeometry, Color, Mesh, Object3D, ShaderChunk, Vector2 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HALLWAY } from '../glsl.ts';
import { grimy } from '../grime.ts';
import { change, mirroring, surfaceOf } from '../materials.ts';
import type { Piece, PieceKind } from './street.ts';

/** `far` is made here and not in the files, and only shutters have it. */
export type Version = 'detailed' | 'simple' | 'far';
export type Shapes = Map<`${PieceKind}/${Version}`, BufferGeometry>;

/** The height of one slat, as in scripts/kit/parts.py. */
const SLAT = 0.075;

/** What a surface is, as written by scripts/kit/shape.py. */
const PAINT = 1;
const GLASS = 2;

let loading: Promise<Shapes> | null = null;
/** The shapes of these parts, from the files that `npm run kit` makes. */
export function loadShapes(pieces: readonly Piece[]): Promise<Shapes> {
  loading ??= readShapes([...new Set(pieces.map((p) => p.kind.slice(0, p.kind.indexOf('/'))))]);
  return loading;
}

async function readShapes(files: string[]): Promise<Shapes> {
  const loader = new GLTFLoader();
  const shapes: Shapes = new Map();
  const scenes = await Promise.all(files.map((file) => loader.loadAsync(`${import.meta.env.BASE_URL}kit/${file}.glb`)));
  for (const { scene } of scenes) {
    scene.traverse((thing) => {
      if (!(thing instanceof Mesh)) return;
      const { geometry, userData } = thing as Mesh;
      const kind = geometry.getAttribute('_kind');
      const only = (wanted: number) => new BufferAttribute(Float32Array.from({ length: kind.count }, (_, i) => (Math.round(kind.getX(i)) === wanted ? 1 : 0)), 1);
      geometry.setAttribute('painted', only(PAINT)).setAttribute('glass', only(GLASS)).deleteAttribute('_kind');
      const { name } = userData as { name: `${PieceKind}/${Version}` };
      // The simple shutters have flat fields, a little darker than their frame, and simple roller doors are flat. The shader draws slats on those.
      const color = geometry.getAttribute('color');
      const drawn = name.startsWith('shutters') && name.endsWith('simple');
      const rolls = name.startsWith('shopfront') && name.endsWith('simple');
      const painted = geometry.getAttribute('painted');
      geometry.setAttribute('pane', acrossGlass(geometry));
      geometry.setAttribute('slats', new BufferAttribute(Float32Array.from({ length: color.count }, (_, i) => ((drawn && color.getX(i) < 0.95) || (rolls && painted.getX(i) > 0.5) ? 1 : 0)), 1));
      shapes.set(name, geometry);
      if (drawn) shapes.set(name.replace('simple', 'far') as `${PieceKind}/${Version}`, withoutFrame(geometry));
    });
  }
  return shapes;
}

/** How much of a leaf is frame, and how much is the darker field with the slats. */
const FRAME = 0.35;
/** Only the flat fields of a simple shutter, in the color that field and frame have together from far away. */
export function withoutFrame(simple: BufferGeometry): BufferGeometry {
  const [slats, index] = [simple.getAttribute('slats'), simple.index!];
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (corners.every((c) => slats.getX(c) > 0.5)) kept.push(...corners);
  }
  const used = [...new Set(kept)];
  const at = new Map(used.map((corner, i) => [corner, i]));
  const far = new BufferGeometry();
  for (const [name, from] of Object.entries(simple.attributes)) {
    const size = from.itemSize;
    // The same kind of numbers as in the file, because three.js puts all versions in one list.
    const list = new BufferAttribute(from.array.slice(0, used.length * size), size, from.normalized);
    for (const [i, corner] of used.entries()) for (let k = 0; k < size; k++) {
      const value = from.getComponent(corner, k);
      list.setComponent(i, k, name === 'color' && k < 3 ? value + (1 - value) * FRAME : value);
    }
    far.setAttribute(name, list);
  }
  return far.setIndex(kept.map((corner) => at.get(corner)!));
}

/** Picks one of 8 hallways from where a door stands. Its number is kept in `pane`, as twice that many whole steps across. */
const HALL_PICK = [0.37, 0.61] as const;
const hallOf = ([x, , z]: Piece['at']) => {
  const spot = x * HALL_PICK[0] + z * HALL_PICK[1];
  return Math.floor(8 * (spot - Math.floor(spot)));
};

/** Where each corner lies on the shape's glass, from 0 to 1 across and up. */
function acrossGlass(geometry: BufferGeometry): BufferAttribute {
  const [position, glass] = [geometry.getAttribute('position'), geometry.getAttribute('glass')];
  const box = new Box2();
  const corner = new Vector2();
  for (let i = 0; i < position.count; i++) if (glass.getX(i) > 0.5) box.expandByPoint(corner.set(position.getX(i), position.getY(i)));
  const size = box.getSize(new Vector2()).max(new Vector2(0.01, 0.01));
  return new BufferAttribute(Float32Array.from({ length: position.count * 2 }, (_, i) => (
    glass.getX(i >> 1) < 0.5 ? 0 : i % 2 ? (position.getY(i >> 1) - box.min.y) / size.y : (position.getX(i >> 1) - box.min.x) / size.x)), 2);
}

const TINT = 'vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );';
/** Paints only the surfaces that take the building's paint. */
const material = change(mirroring(grimy(surfaceOf({ vertexColors: true, roughness: 0.75, sheen: 0.2 })), 'attribute'), 'kit', (shader) => {
  if (!ShaderChunk.color_vertex.includes(TINT)) throw new Error('three.js colors batches in another way now. See src/scene/kit/pieces.ts');
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float painted;\nattribute float slats;\nattribute vec2 pane;\nvarying vec2 vSlats;\nvarying vec2 vPane;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>\nvPane = pane;\n#ifdef USE_BATCHING\nvPane.x += 2.0 * floor(8.0 * fract(dot(batchingMatrix[3].xz, vec2(${HALL_PICK.join(', ')}))));\n#endif\nvSlats = vec2(slats, position.y / ${SLAT});`)
    .replace('#include <color_vertex>', ShaderChunk.color_vertex.replace(TINT, `if (painted > 0.5) ${TINT}`));
  // The window over a house door is lit at night.
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec2 vSlats;\nvarying vec2 vPane;\nfloat below = 0.0;\n${HALLWAY}`)
    // Fades out before a slat is smaller than two pixels, so it can't turn into waves.
    .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 + 0.4 * step(0.5, vSlats.x) * sin(vSlats.y * 6.2832) * (1.0 - smoothstep(0.2, 0.5, fwidth(vSlats.y)));\n{\n  // Rain left dark threads and dust on everything that hangs on these walls.\n  float along = vWhere.x - vWhere.z;\n  float bent = along + 0.5 * fxNoise(vec2(along * 0.9, vWhere.y * 0.4));\n  float thread = smoothstep(0.4, 0.95, fxNoise(vec2(bent * 5.0, vWhere.y * 0.9))) * smoothstep(0.45, 0.75, fxNoise(vec2(along * 0.8, vWhere.y * 0.3 + 9.0)));\n  diffuseColor.rgb *= 1.0 - 0.3 * thread - 0.16 * fxCloud(vec2(along, vWhere.y) * 0.6);\n  // Water stands on balcony floors and comes through: damp patches below, and rust from the iron inside.\n  below = smoothstep(0.9, 0.98, dot(normalize(vNormal), normalize((viewMatrix * vec4(0.0, -1.0, 0.0, 0.0)).xyz)));\n  float damp = smoothstep(0.42, 0.66, fxCloud(vWhere.xz * 1.5 + vWhere.y));\n  diffuseColor.rgb *= 1.0 - 0.45 * below * damp;\n  float rusty = smoothstep(0.6, 0.8, fxCloud(vWhere.xz * 2.6 + vWhere.y * 3.0 + 30.0));\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.09, 0.04), 0.6 * below * rusty);\n}')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vGlass > 0.5) totalEmissiveRadiance += vec3(1.0, 0.55, 0.2) * hallway(vec2(mod(vPane.x, 2.0), vPane.y), fract(floor(vPane.x / 2.0) * 0.375 + 0.1)) * uNight * 0.4;\n// The street throws a little lamplight up at the floors.\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * below * uNight * 0.05;');
});

const place = new Object3D();
function matrixOf({ at, scale, turn }: Piece) {
  place.position.set(...at);
  place.rotation.y = turn;
  place.scale.set(...scale);
  place.updateMatrix();
  return place.matrix;
}

function shapeOf(shapes: Shapes, name: `${PieceKind}/${Version}`): BufferGeometry {
  const shape = shapes.get(name);
  if (!shape) throw new Error(`public/kit has no ${name}. Run: npm run kit`);
  return shape;
}

/** All pieces in one fixed mesh, already painted. */
export function merged(pieces: readonly Piece[], shapes: Shapes, version: Version): Mesh {
  const paint = new Color();
  const all = mergeGeometries(pieces.map((piece) => {
    const shape = shapeOf(shapes, `${piece.kind}/${version}`).clone().applyMatrix4(matrixOf(piece));
    const [color, painted] = [shape.getAttribute('color'), shape.getAttribute('painted')];
    const [pane, glass] = [shape.getAttribute('pane'), shape.getAttribute('glass')];
    for (let i = 0; i < pane.count; i++) if (glass.getX(i) > 0.5) pane.setX(i, pane.getX(i) + 2 * hallOf(piece.at));
    paint.setHex(piece.color);
    for (let i = 0; i < color.count; i++) if (painted.getX(i)) color.setXYZ(i, color.getX(i) * paint.r, color.getY(i) * paint.g, color.getZ(i) * paint.b);
    return shape;
  }));
  return new Mesh(all, material);
}

/** All pieces in one draw call, each in one of these versions, simple at first. Only the ones in view are drawn. `ids` are the numbers of the shapes inside it. */
export function batch(pieces: readonly Piece[], shapes: Shapes, versions: readonly Version[]) {
  const names = [...new Set(pieces.map((p) => p.kind))].flatMap((kind) => versions.filter((v) => v !== 'far' || shapes.has(`${kind}/far`)).map((v) => `${kind}/${v}` as const));
  const used = names.map((name) => shapeOf(shapes, name));
  const total = (count: (g: BufferGeometry) => number) => used.reduce((sum, g) => sum + count(g), 0);
  const mesh = new BatchedMesh(pieces.length, total((g) => g.getAttribute('position').count), total((g) => g.index!.count), material);
  // Nothing here is see-through, so the order doesn't matter.
  mesh.sortObjects = false;
  const ids = new Map(names.map((name, i) => [name, mesh.addGeometry(used[i]!)]));
  const color = new Color();
  for (const piece of pieces) {
    const instance = mesh.addInstance(ids.get(`${piece.kind}/simple`)!);
    mesh.setMatrixAt(instance, matrixOf(piece));
    mesh.setColorAt(instance, color.setHex(piece.color));
  }
  mesh.computeBoundingBox();
  mesh.computeBoundingSphere();
  return { mesh, ids };
}
