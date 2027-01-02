import type { Pt } from '../shared/geometry.ts';

/** From OSM, in the map's meters, with the ids as keys. raml.json has no field for them. */
export const FOUNTAINS: ReadonlyMap<string, Pt> = new Map([
  ['way/1471685007', [-67.12, -48.15]],
  ['way/1471685008', [-11.67, -88.37]],
]);
export const BINS: ReadonlyMap<string, Pt> = new Map([
  ['node/9641958536', [-29.97, 67.22]], ['node/9641958550', [-8.26, 41.83]], ['node/9641958553', [97.85, -42]],
  ['node/9641958559', [-100.14, 147.7]], ['node/9641958561', [96.38, -62.58]], ['node/9641958562', [50.21, -22.98]],
  ['node/9641958563', [74.84, -50.47]], ['node/9641958572', [-31.12, 85.39]], ['node/9407937908', [404.38, 307.91]],
  ['node/11645472081', [786.86, 192.29]],
]);
export const TAPS: ReadonlyMap<string, Pt> = new Map([
  ['node/9388509237', [-68.19, 36]], ['node/9388509239', [-65.62, 38.22]],
]);
