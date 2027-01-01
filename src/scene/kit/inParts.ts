import { type BatchedMesh, Box3, type BufferGeometry, type Camera, type DirectionalLight, Frustum, Group, Matrix4, Mesh, Sphere, Vector3 } from 'three';
import { inGroups, merged, rangesOf, type Ranges, sharing, type Shapes } from './pieces.ts';
import type { Piece } from './street.ts';

/** A piece changes over a little farther away than it changes back, so it doesn't flip back and forth. */
export const EXTRA = 2;
/** Farther than this, the frame around the slats and the bars of a railing are thinner than half a pixel, and shutters and balconies are drawn without them. */
export const FAR = 120;
/** How many groups of neighbors the pieces are cut into. A power of two. */
const GROUPS = 256;
/** The most draw calls: for what is in view, and for its near shadows. */
const CALLS = { shown: 6, shadow: 4 };

/** What is drawn, what casts shadows, how to choose the versions for someone who looks from a spot, and what to do right before drawing. */
export type Drawn = {
  shown: BatchedMesh | Group;
  shadow: BatchedMesh | Group;
  choose: (x: number, y: number, z: number) => void;
  aim?: (camera: Camera, light: DirectionalLight) => void;
};

/** Groups in a row that are drawn together, from the first up to but not including the last. */
export type Run = { from: number; to: number; far: boolean };
/** How many corners a row of groups has. */
type Weight = (from: number, to: number, far: boolean) => number;

/**
 * Joins the groups in view to at most `most` runs, and adds as little as possible to draw: what lies between two runs is drawn too, and
 * far groups that are joined to near ones are drawn like those.
 */
export function runsOf(inView: readonly boolean[], far: readonly boolean[], most: number, weight: Weight): Run[] {
  const runs: Run[] = [];
  for (const [i, seen] of inView.entries()) {
    const last = runs.at(-1);
    if (!seen) continue;
    if (last?.to === i && last.far === far[i]) last.to++;
    else runs.push({ from: i, to: i + 1, far: far[i]! });
  }
  const join = (a: Run, b: Run): Run => ({ from: a.from, to: b.to, far: a.far && b.far });
  const size = ({ from, to, far: away }: Run) => weight(from, to, away);
  while (runs.length > most) {
    let [best, least] = [0, Infinity];
    for (let i = 0; i + 1 < runs.length; i++) {
      const more = size(join(runs[i]!, runs[i + 1]!)) - size(runs[i]!) - size(runs[i + 1]!);
      if (more < least) [best, least] = [i, more];
    }
    runs.splice(best, 2, join(runs[best]!, runs[best + 1]!));
  }
  return runs;
}

/**
 * All pieces in a few draw calls, never detailed, for browsers that can't draw them all at once. The pieces lie in one list, neighbors
 * beside each other, and each call draws a range of it. What is out of view is left out, as far as the number of calls allows.
 */
export function inParts(pieces: readonly Piece[], shapes: Shapes): Drawn {
  const groups = inGroups(pieces, GROUPS);
  const inOrder = groups.flat();
  const firsts = groups.reduce<number[]>((list, { length }) => [...list, list.at(-1)! + length], [0]);
  const version = (name: 'simple' | 'far') => ({ all: merged(inOrder, shapes, name), ranges: rangesOf(inOrder, shapes, name) });
  const [simple, far] = [version('simple'), version('far')];
  const range = (ranges: Ranges, from: number, to: number) => ranges(firsts[from]!, firsts[to]! - firsts[from]!);
  const weight: Weight = (from, to, away) => range(away ? far.ranges : simple.ranges, from, to).count;

  const { index, attributes: { position } } = simple.all.geometry as BufferGeometry;
  const boxes = groups.map((_, i) => {
    const [box, corner, { start, count }] = [new Box3(), new Vector3(), range(simple.ranges, i, i + 1)];
    for (let k = start; k < start + count; k++) box.expandByPoint(corner.fromBufferAttribute(position!, index!.getX(k)));
    return box;
  });
  const around = boxes.reduce((all, box) => all.union(box), new Box3()).getBoundingSphere(new Sphere());

  /** The meshes for the calls. Each can draw any range, near or far. */
  const meshes = (count: number) => {
    const list = Array.from({ length: count }, () => {
      const [near, away] = [sharing(simple.all.geometry, around), sharing(far.all.geometry, around)];
      const mesh = new Mesh(near, simple.all.material);
      // What is out of view is left out here already.
      mesh.frustumCulled = false;
      return { mesh, near, away };
    });
    const draw = (runs: readonly Run[]) => {
      for (const [i, { mesh, near, away }] of list.entries()) {
        const run = runs[i];
        mesh.visible = !!run;
        if (!run) continue;
        const { start, count: corners } = range(run.far ? far.ranges : simple.ranges, run.from, run.to);
        mesh.geometry = run.far ? away : near;
        mesh.geometry.setDrawRange(start, corners);
      }
    };
    draw([{ from: 0, to: groups.length, far: false }]);
    return { group: new Group().add(...list.map(({ mesh }) => mesh)), draw };
  };
  const [shown, shadow] = [meshes(CALLS.shown), meshes(CALLS.shadow)];

  const isFar = groups.map(() => false);
  const never = groups.map(() => false);
  const [view, matrix] = [new Frustum(), new Matrix4()];
  return {
    shown: shown.group,
    shadow: shadow.group,
    choose(x, y, z) {
      for (const [i, group] of groups.entries()) {
        const away = group.reduce((least, { at }) => Math.min(least, Math.hypot(at[0] - x, at[1] - y, at[2] - z)), Infinity);
        isFar[i] = away > FAR + (isFar[i] ? 0 : EXTRA);
      }
    },
    aim(camera, light) {
      for (const object of [camera, light, light.target]) object.updateMatrixWorld();
      view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      shown.draw(runsOf(boxes.map((box) => view.intersectsBox(box)), isFar, CALLS.shown, weight));
      light.shadow.updateMatrices(light);
      const lit = light.shadow.getFrustum();
      shadow.draw(runsOf(boxes.map((box) => lit.intersectsBox(box)), never, CALLS.shadow, weight));
    },
  };
}
