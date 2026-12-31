import { type BufferGeometry, CylinderGeometry, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { nearestOnSegment, type Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { painted } from './geometry/painted.ts';
import { lampPositions } from './lampPositions.ts';

export const LAMP_HEIGHT = 5;
/** Two lanterns hang from hooks on each post, as in the photos of the square. */
export const ARM = 0.72;

export type Post = { at: Pt; turn: number };
/** Turns the arms across the nearest street. */
function post(at: Pt, streets: Area['streets']): Post {
  const near = streets.filter((s) => s.kind !== 'foot').flatMap((s) => s.line.slice(1).map((b, i) => {
    const q = nearestOnSegment(at, s.line[i]!, b);
    return { q, gap: Math.hypot(q[0] - at[0], q[1] - at[1]) };
  })).toSorted((m, n) => m.gap - n.gap)[0];
  return { at, turn: near ? Math.atan2(at[1] - near.q[1], near.q[0] - at[0]) : 0 };
}

const done = new WeakMap<Area, Post[]>();
/** Every street lamp and which way its arms point. Worked out once per map. */
export function lampPosts(area: Area): Post[] {
  const posts = done.get(area) ?? lampPositions(area).map((at) => post(at, area.streets));
  done.set(area, posts);
  return posts;
}

/**
 * A simple lamp that only casts a shadow: from the real shape it would cost four times the triangles, and draw calls
 * of its own. A little thicker than the post, because the shadow picture blurs thin things away.
 */
export const lampCaster = (): BufferGeometry => painted(mergeGeometries([
  new CylinderGeometry(0.075, 0.11, LAMP_HEIGHT + 0.45, 4, 1, true).translate(0, (LAMP_HEIGHT + 0.45) / 2, 0),
  new CylinderGeometry(0.17, 0.27, 0.8, 4, 1, true).translate(0, 0.4, 0),
  ...[-1, 1].flatMap((s) => [
    new TorusGeometry(ARM / 2, 0.035, 2, 3, Math.PI).translate((s * ARM) / 2, LAMP_HEIGHT + 0.3, 0),
    new CylinderGeometry(0.08, 0.28, 0.3, 4, 1, true).translate(s * ARM, LAMP_HEIGHT + 0.12, 0),
  ]),
]), '#a9aeaa');
