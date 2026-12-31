import type { Pt } from './geometry.ts';

export type View = {
  from: Pt;
  /** Height of the camera, when it isn't at eye height. */
  up?: number;
  to: [x: number, y: number, z: number];
  fov: number;
};

/** Fixed places to look from. Open one with ?view=photo-1. */
export const VIEWS = {
  // Where free photos of these places were taken, roughly. Listed in docs/reference/buildings.md.
  'photo-1': { from: [80, -80], to: [52, 10, -62], fov: 62 },
  'photo-2': { from: [-66, -72], to: [-122, 11, -48], fov: 62 },
  'photo-3': { from: [-72, 8], to: [-73, 17, 60], fov: 68 },
  'photo-4': { from: [-56, 92], to: [-41, 8, 106], fov: 72 },
  'photo-5': { from: [-54, 98], to: [-70, 20, 128], fov: 75 },
  'photo-6': { from: [-27, 77], to: [-86, 10, 134], fov: 65 },
  // Other kinds of places, to see what a change does to the rest of the map.
  corniche: { from: [-30, -160], to: [-130, 6, -108], fov: 70 },
  station: { from: [96, -111], to: [130, 3.5, -139], fov: 70 },
  shopping: { from: [88, -46], to: [126, 5, -5], fov: 70 },
  // Saad Zaghloul Street on both sides of the part that got the building kit first.
  'saad-west': { from: [-196, 231], to: [-128, 9, 184], fov: 70 },
  'saad-east': { from: [-14, 55], to: [36, 8, 8], fov: 70 },
  'nabi-daniel': { from: [8, 166], to: [-14, 8, 112], fov: 70 },
  // The same street from its other end. Only taken at night.
  'nabi-daniel-north': { from: [-26, 83], to: [-6, 8, 131], fov: 70 },
  'talaat-noaman': { from: [-160, 39], to: [-180, 9, -16], fov: 70 },
  'hassan-fadaly': { from: [96, 55], to: [140, 8, 29], fov: 70 },
  'side-street': { from: [44, 387.3], to: [14, 5, 377], fov: 70 },
  east: { from: [576, 12], to: [658, 6, -37], fov: 70 },
  above: { from: [-140, -240], up: 90, to: [90, 0, 40], fov: 60 },
} satisfies Record<string, View>;

export type ViewName = keyof typeof VIEWS;

export const viewNamed = (name: string | null): View | null =>
  name !== null && Object.hasOwn(VIEWS, name) ? VIEWS[name as ViewName] : null;

const DAY = 10;
const NIGHT = 22;
/** Sunset, when the sky is pink. */
const DUSK = 18;
const AT_NIGHT: readonly ViewName[] = [
  'corniche', 'station', 'shopping', 'side-street',
  'photo-6', 'saad-west', 'saad-east', 'nabi-daniel', 'nabi-daniel-north', 'talaat-noaman', 'hassan-fadaly',
];
const ONLY_AT_NIGHT: readonly ViewName[] = ['nabi-daniel-north'];

/** The pictures `npm run shots` takes. */
export const SHOTS: readonly { file: string; view: ViewName; hour: number }[] = [
  ...(Object.keys(VIEWS) as ViewName[]).filter((view) => !ONLY_AT_NIGHT.includes(view)).map((view) => ({ file: view, view, hour: DAY })),
  ...AT_NIGHT.map((view) => ({ file: `${view}-night`, view, hour: NIGHT })),
  { file: 'corniche-dusk', view: 'corniche', hour: DUSK },
];
