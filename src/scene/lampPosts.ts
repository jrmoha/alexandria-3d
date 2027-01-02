import { type BufferGeometry, CylinderGeometry, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { distToLine, nearestOnSegment, type Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { painted } from './geometry/painted.ts';
import { lampPositions } from './lampPositions.ts';

export const LAMP_HEIGHT = 5;
/** Two lanterns hang from hooks on each post, as in the photos of the square. On one street there is one, over the road. */
export const ARM = 0.72;

/**
 * Street photos 9, 11 and 13 show lamps with one arm on this street at Metro Cinema, and photo 4 shows two arms between the Trianon
 * junction and the sea. So the map has one arm from the junction inland. See docs/reference/buildings.md.
 */
const ONE_ARM = { street: 'شارع صفيه زغلول', from: [86, -56] as Pt, inland: [0.66, 0.75] as Pt };
/** Meters from the middle of that street to its lamps, with a little room. Some side lanes are closer to them. */
const BESIDE = 5.7;
/** Whether a lamp stands on the part of the street with one arm. */
export function hasOneArm(at: Pt, streets: Area['streets']): boolean {
  const { street, from, inland } = ONE_ARM;
  if ((at[0] - from[0]) * inland[0] + (at[1] - from[1]) * inland[1] < 0) return false;
  return streets.some((s) => s.name === street && distToLine(at, s.line) < BESIDE);
}

export type Post = { at: Pt; turn: number; arms: 1 | 2 };
/** The sides of a post that have an arm. Positive is toward the road. */
export const armsOf = ({ arms }: Pick<Post, 'arms'>): number[] => (arms === 1 ? [1] : [-1, 1]);
/** Turns the arms across the nearest street. A single arm always reaches over its own street. */
function post(at: Pt, streets: Area['streets']): Post {
  const single = hasOneArm(at, streets);
  const near = streets.filter((s) => (single ? s.name === ONE_ARM.street : s.kind !== 'foot')).flatMap((s) => s.line.slice(1).map((b, i) => {
    const q = nearestOnSegment(at, s.line[i]!, b);
    return { q, gap: Math.hypot(q[0] - at[0], q[1] - at[1]) };
  })).toSorted((m, n) => m.gap - n.gap)[0];
  return { at, turn: near ? Math.atan2(at[1] - near.q[1], near.q[0] - at[0]) : 0, arms: single ? 1 : 2 };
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
export const lampCaster = (arms: Post['arms'] = 2): BufferGeometry => painted(mergeGeometries([
  new CylinderGeometry(0.075, 0.11, LAMP_HEIGHT + 0.45, 4, 1, true).translate(0, (LAMP_HEIGHT + 0.45) / 2, 0),
  new CylinderGeometry(0.17, 0.27, 0.8, 4, 1, true).translate(0, 0.4, 0),
  ...armsOf({ arms }).flatMap((s) => [
    new TorusGeometry(ARM / 2, 0.035, 2, 3, Math.PI).translate((s * ARM) / 2, LAMP_HEIGHT + 0.3, 0),
    new CylinderGeometry(0.08, 0.28, 0.3, 4, 1, true).translate(s * ARM, LAMP_HEIGHT + 0.12, 0),
  ]),
]), '#a9aeaa');
