import type { Pt } from '../shared/geometry.ts';

/**
 * From OSM, in the map's meters, with the ids as keys: car parks, and the grounds of the medical campus and a school.
 * raml.json has no field for them. The band of parking around Saad Zaghloul Square (`way/1262955453`) is left out:
 * as asphalt it looks like one more lane. OSM doesn't say what the yards are paved with.
 */
export const GROUNDS: ReadonlyMap<string, { kind: 'parking' | 'yard'; outer: Pt[] }> = new Map([
  ['way/28826289', { kind: 'yard', outer: [
    [352.37, -258.01], [462.08, -56.09], [470.75, -48.74], [481.15, -49.16], [529.51, -74.67], [544.79, -54.09], [555.85, -39.18],
    [558.66, -40.71], [582.09, -53.5], [677.59, -105.61], [704.81, -122.98], [701.54, -130.93], [715.77, -158.8], [720.26, -170.48],
    [717.62, -181.97], [715.33, -194.18], [644.99, -404.63], [635.95, -408.22],
  ] }],
  ['way/380901460', { kind: 'parking', outer: [
    [379.02, 422.17], [374.4, 434.25], [381.7, 459.97], [430.79, 470.96], [436.36, 438.65],
  ] }],
  ['way/655976348', { kind: 'yard', outer: [
    [301.42, 69.66], [323.9, 121.57], [358.44, 106.62], [355.79, 100.51], [335.98, 54.71],
  ] }],
  ['way/1113132940', { kind: 'parking', outer: [
    [-94.37, 381.88], [-43.58, 399.14], [-32.22, 368.4], [-86.08, 353.1],
  ] }],
]);
