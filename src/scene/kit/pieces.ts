import { BatchedMesh, Box2, BufferAttribute, BufferGeometry, Color, Mesh, Object3D, ShaderChunk, type Sphere, Vector2, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HALLWAY } from '../glsl.ts';
import { grimy } from '../grime.ts';
import { change, mirroring, surfaceOf } from '../materials.ts';
import type { Piece, PieceKind } from './street.ts';

/** `far` is made here and not in the files, and everything has it except shop fronts. */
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
  const scenes = await Promise.all(files.map((file) => loader.loadAsync(`${import.meta.env.BASE_URL}kit/${file}.glb`)));
  return shapesIn(scenes.map(({ scene }) => scene));
}

/** All shapes in the files, and the far versions made from them. */
export function shapesIn(scenes: readonly Object3D[]): Shapes {
  const shapes: Shapes = new Map();
  for (const scene of scenes) {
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
      if (/balcony.*simple$/.test(name)) shapes.set(name.replace('simple', 'far') as `${PieceKind}/${Version}`, farBalcony(name, geometry));
      if (/^(air-conditioner|door).*simple$/.test(name)) shapes.set(name.replace('simple', 'far') as `${PieceKind}/${Version}`, farFitting(geometry));
      if (/^(cornice|[a-z]+-head).*simple$/.test(name)) shapes.set(name.replace('simple', 'far') as `${PieceKind}/${Version}`, farLedge(geometry));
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

/** Nothing on a balcony that is wider than this is a bar or a baluster. */
const THIN = 0.13;
/** How much higher the rails of a far iron balcony are, for the bars between them that it leaves out. */
const BARS = 0.045;
/** How much of its light the floor of a far iron balcony keeps, because bars stood in front of it. */
const BEHIND_BARS = 0.6;
/** A simple balcony without what is thinner than a pixel from far away: no iron bars, and stone balusters with three flat sides. */
export function farBalcony(name: string, simple: BufferGeometry): BufferGeometry {
  const [position, color, painted] = [simple.getAttribute('position'), simple.getAttribute('color'), simple.getAttribute('painted')];
  const far = simple.clone();
  const [moved, shaded, normal] = [far.getAttribute('position'), far.getAttribute('color'), far.getAttribute('normal')];
  const kept: number[] = [];
  for (const corners of partsOf(simple)) {
    const all = [...new Set(corners)];
    const range = (get: (i: number) => number) => [Math.min(...all.map(get)), Math.max(...all.map(get))] as const;
    const [[x0, x1], [y0, y1], [z0, z1]] = [range((i) => position.getX(i)), range((i) => position.getY(i)), range((i) => position.getZ(i))];
    const thin = x1 - x0 < THIN && z1 - z0 < THIN;
    const iron = painted.getX(all[0]!) < 0.5 && color.getX(all[0]!) < 0.2;
    if (iron) {
      // Bars, posts, and the lowest of the four rails, which lies just above the floor.
      if (thin || y1 < 0.1) continue;
      const middle = (y0 + y1) / 2;
      // The top rail only grows down, so the balcony stays as high as it is.
      for (const i of all) {
        const up = position.getY(i) > middle;
        moved.setY(i, position.getY(i) + (up ? (y1 > 0.9 ? 0 : BARS / 2) : y1 > 0.9 ? -BARS : -BARS / 2));
      }
    } else if (thin && corners.length > 36) {
      kept.push(...threeSided(all, simple, [(x0 + x1) / 2, (z0 + z1) / 2], [y0, y1]));
      continue;
    } else if (x1 - x0 > 2 && name.startsWith('iron')) {
      for (const i of all) if (normal.getY(i) > 0.7) for (let k = 0; k < 3; k++) shaded.setComponent(i, k, color.getComponent(i, k) * BEHIND_BARS);
    }
    kept.push(...corners);
  }
  // Nobody in the street sees what looks at the wall, or the undersides of what stands on the floor.
  return far.setIndex(name.startsWith('stone') ? facing(far, kept, (out, low) => out.z > -0.9 && !(out.y < -0.9 && Math.abs(low) < 0.001)) : kept);
}

/** The triangles of a list that are still wanted, by the way they face and their lowest corner. */
function facing(geometry: BufferGeometry, corners: readonly number[], wanted: (out: Vector3, low: number) => boolean): number[] {
  const position = geometry.getAttribute('position');
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  const kept: number[] = [];
  for (let i = 0; i < corners.length; i += 3) {
    const three = corners.slice(i, i + 3);
    for (const [k, spot] of [a, b, c].entries()) spot.fromBufferAttribute(position, three[k]!);
    const low = Math.min(a.y, b.y, c.y);
    if (wanted(b.sub(a).cross(c.sub(a)).normalize(), low)) kept.push(...three);
  }
  return kept;
}

/** Brackets of an air conditioner are narrower than this, and the threshold of a door is lower. */
const SMALL = 0.06;
/**
 * A simple air conditioner or door without its smallest parts and without what looks at the wall. Of fans, panels and glass only the front
 * is left, and the frame of a door has no tops and undersides, which are 10 cm deep.
 */
export function farFitting(simple: BufferGeometry): BufferGeometry {
  const position = simple.getAttribute('position');
  const kept = partsOf(simple).flatMap((corners) => {
    const size = (get: (i: number) => number) => Math.max(...corners.map(get)) - Math.min(...corners.map(get));
    const [wide, high, deep] = [size((i) => position.getX(i)), size((i) => position.getY(i)), size((i) => position.getZ(i))];
    if (wide < SMALL || high < SMALL) return [];
    return facing(simple, corners, (out) => (deep < FLAT ? out.z > 0.7 : out.z > -0.9 && (deep > 0.2 || Math.abs(out.y) < 0.7)));
  });
  return simple.clone().setIndex(kept);
}

/** A part of a window head that stands out less than this is a flat field. */
const FLAT = 0.07;
/** How much of their light the blocks under a roof edge keep as one band, because there are shadows between them. */
const BETWEEN_BLOCKS = 0.8;
/** A simple roof edge or window head without the faces against the wall, with one band for the blocks and only the front of flat fields. */
export function farLedge(simple: BufferGeometry): BufferGeometry {
  const position = simple.getAttribute('position');
  const far = simple.clone();
  const [moved, shaded, normal] = [far.getAttribute('position'), far.getAttribute('color'), far.getAttribute('normal')];
  const parts = partsOf(simple).map((corners) => {
    const all = [...new Set(corners)];
    const ends = (get: (i: number) => number) => [Math.min(...all.map(get)), Math.max(...all.map(get))] as const;
    return { corners, all, x: ends((i) => position.getX(i)), z: ends((i) => position.getZ(i)) };
  });
  const isBlock = ({ x }: (typeof parts)[number]) => x[1] - x[0] < 0.1;
  const blocks = parts.filter(isBlock);
  const kept: number[] = [];
  const keep = (corners: readonly number[], seen: (i: number) => boolean) => {
    for (let i = 0; i < corners.length; i += 3) if (seen(corners[i]!)) kept.push(...corners.slice(i, i + 3));
  };
  const rest = parts.filter((part) => !isBlock(part));
  for (const { corners, all, x, z } of rest) {
    const top = Math.max(...all.map((i) => position.getY(i)));
    const foot = Math.min(...all.map((i) => position.getY(i)));
    // Nobody sees its top where the underside of a wider stone lies on it, all the way. The feet of an arch leave it open between them.
    const middle = (x[0] + x[1]) / 2;
    const covered = rest.some((other) => other.corners !== corners && other.x[0] <= x[0] && other.x[1] >= x[1] && other.z[1] >= z[1] - 0.001
      && other.corners.some((_, k) => {
        if (k % 3) return false;
        const three = other.corners.slice(k, k + 3);
        const across = three.map((i) => position.getX(i));
        return three.every((i) => normal.getY(i) < -0.9 && Math.abs(position.getY(i) - top) < 0.011) && Math.min(...across) <= middle && Math.max(...across) >= middle;
      }));
    // The small undersides of brackets are left out as well.
    const bracket = x[1] - x[0] < 0.2;
    keep(corners, (i) => normal.getZ(i) > (z[1] - z[0] < FLAT ? 0.7 : -0.9)
      && !(covered && normal.getY(i) > 0.9 && position.getY(i) > top - 0.001)
      && !(bracket && normal.getY(i) < -0.9 && position.getY(i) < foot + 0.001));
  }
  const [band] = blocks;
  if (band) {
    const [from, to] = [Math.min(...blocks.map((b) => b.x[0])), Math.max(...blocks.map((b) => b.x[1]))];
    const middle = (band.x[0] + band.x[1]) / 2;
    for (const i of band.all) {
      moved.setX(i, position.getX(i) < middle ? from : to);
      for (let k = 0; k < 3; k++) shaded.setComponent(i, k, shaded.getComponent(i, k) * BETWEEN_BLOCKS);
    }
    // Its top is against the roof edge.
    keep(band.corners, (i) => normal.getZ(i) > -0.9 && normal.getY(i) < 0.9);
  }
  return far.setIndex(kept);
}

/** The corners of the triangles of each part: a slab, a rail, a bar. Parts that touch share a corner. */
function partsOf(geometry: BufferGeometry): number[][] {
  const [position, index] = [geometry.getAttribute('position'), geometry.index!];
  const spot = (i: number) => [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 1e4)).join();
  const above = new Map<string, string>();
  const top = (key: string): string => {
    let at = key;
    for (let next = above.get(at); next !== undefined; next = above.get(at)) at = next;
    return at;
  };
  for (let i = 0; i < index.count; i++) {
    const [one, other] = [top(spot(index.getX(i))), top(spot(index.getX(i - (i % 3))))];
    if (one !== other) above.set(one, other);
  }
  const parts = new Map<string, number[]>();
  for (let i = 0; i < index.count; i++) {
    const key = top(spot(index.getX(i)));
    const part = parts.get(key);
    if (part) part.push(index.getX(i));
    else parts.set(key, [index.getX(i)]);
  }
  return [...parts.values()];
}

/** Three upright sides between the lowest and the highest ring of a round part, from corners that it has. */
function threeSided(all: readonly number[], geometry: BufferGeometry, [x, z]: readonly [number, number], [low, high]: readonly [number, number]): number[] {
  const [position, normal] = [geometry.getAttribute('position'), geometry.getAttribute('normal')];
  const round = (i: number) => Math.atan2(position.getZ(i) - z, position.getX(i) - x);
  // Without the corners of its flat ends, which are lit from above or below.
  const ring = (up: number) => all.filter((i) => Math.abs(position.getY(i) - up) < 0.001 && Math.abs(normal.getY(i)) < 0.7);
  const [foot, head] = [ring(low), ring(high)];
  const nearest = (list: readonly number[], angle: number) => list.reduce((best, i) => (Math.cos(round(i) - angle) > Math.cos(round(best) - angle) ? i : best));
  const start = round(foot[0]!);
  const [a, b, c] = [0, 1, 2].map((k) => start + (k * Math.PI * 2) / 3).map((angle) => [nearest(foot, angle), nearest(head, angle)] as const) as [Side, Side, Side];
  // Going from x to z is clockwise seen from above, so this order faces out.
  return ([[a, b], [b, c], [c, a]] as const).flatMap(([p, q]) => [p[0], p[1], q[1], p[0], q[1], q[0]]);
}
type Side = readonly [foot: number, head: number];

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

/** The pieces in `count` groups of about the same size, each as close together as possible. `count` is a power of two. */
export function inGroups<T extends Pick<Piece, 'at'>>(pieces: readonly T[], count: number): T[][] {
  if (count <= 1 || pieces.length < 2) return pieces.length ? [[...pieces]] : [];
  const wide = (k: 0 | 2) => pieces.reduce((most, { at }) => Math.max(most, at[k]), -Infinity) - pieces.reduce((least, { at }) => Math.min(least, at[k]), Infinity);
  const k = wide(0) > wide(2) ? 0 : 2;
  const inOrder = pieces.toSorted((a, b) => a.at[k] - b.at[k]);
  const half = Math.ceil(inOrder.length / 2);
  return [inOrder.slice(0, half), inOrder.slice(half)].flatMap((part) => inGroups(part, count / 2));
}

/** Which version of a kind is drawn: simple where there is no far one. */
const versionOf = (shapes: Shapes, kind: PieceKind, version: Version) => shapeOf(shapes, version === 'far' && !shapes.has(`${kind}/far`) ? `${kind}/simple` : `${kind}/${version}`);

/** Where the triangles of some pieces in a row start in the mesh of `merged`, and how many corners they have. */
export type Ranges = (first: number, count: number) => { start: number; count: number };
export function rangesOf(pieces: readonly Piece[], shapes: Shapes, version: Version): Ranges {
  const starts = [0];
  for (const { kind } of pieces) starts.push(starts.at(-1)! + versionOf(shapes, kind, version).index!.count);
  return (first, count) => ({ start: starts[first]!, count: starts[first + count]! - starts[first]! });
}

/** Another geometry with the same lists, to draw a range of them. It takes no more memory on the graphics card. None of them may be disposed of alone. */
export function sharing(whole: BufferGeometry, around: Sphere): BufferGeometry {
  const part = new BufferGeometry().setIndex(whole.index);
  for (const [name, list] of Object.entries(whole.attributes)) part.setAttribute(name, list);
  part.boundingSphere = around;
  return part;
}

/** All pieces in one fixed mesh, already painted. */
export function merged(pieces: readonly Piece[], shapes: Shapes, version: Version): Mesh {
  const paint = new Color();
  const all = mergeGeometries(pieces.map((piece) => {
    const shape = versionOf(shapes, piece.kind, version).clone().applyMatrix4(matrixOf(piece));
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
