import { type MeshStandardMaterial, Vector2, Vector3, Vector4 } from 'three';
import { NOISE } from './glsl.ts';
import { change, surfaceOf } from './materials.ts';
import { night, PALE_AT_NIGHT } from './night.ts';
import { loaded, surface } from './surfaces.ts';

/** Years of feet, spilled tea and chewing gum. Needs `p`, `near`, and `calm`, which is 1 where the large stains are weaker. */
const TRODDEN = /* glsl */ `
    diffuseColor.rgb *= 1.0 - 0.26 * smoothstep(0.54, 0.74, fxCloud(p * 0.6 + 41.0)) * (1.0 - 0.6 * calm);
    diffuseColor.rgb *= 1.0 - 0.2 * smoothstep(0.7, 0.76, fxNoise(p * 1.1 + 70.0));
    vec2 patchOf = floor(p / 0.55);
    vec2 fromGum = (fract(p / 0.55) - 0.2 - 0.6 * vec2(fxHash(patchOf + 3.0), fxHash(patchOf + 8.0))) * 0.55;
    // More of it where people stand and wait, and of every size.
    float gum = 0.008 + 0.036 * pow(fxHash(patchOf + 5.0), 2.5);
    float waited = smoothstep(0.42, 0.68, fxNoise(p * 0.23 + 90.0));
    diffuseColor.rgb *= 1.0 - (0.2 + 0.3 * fxHash(patchOf + 17.0)) * near * step(0.92 - 0.55 * waited, fxHash(patchOf + 11.0)) * (1.0 - smoothstep(gum - 0.005, gum + 0.005 + w.y, length(fromGum)));`;

/**
 * The square at the station lies on two layers, the city's own paving and the filling behind its sidewalks. Both draw the same worn paths and mended
 * parts from the position on the map, so that none is cut off where the layers meet. Needs `p`, `w`, `near` and `slab`, the position in slabs of 0.6 m.
 */
const CROSSED = /* glsl */ `
    // The square at the station: paths that feet have worn, and places where slabs were taken out and put back.
    float open = 1.0 - smoothstep(uSquare.z * 0.8, uSquare.z, distance(p, uSquare.xy));
    // Nobody walks in a straight line, and not all in the same place.
    float ragged = 0.0;
    vec2 stray = p;
    if (open > 0.0) {
      ragged = 0.55 * (fxCloud(p * 1.3 + 14.0) - 0.4);
      stray += 3.2 * (vec2(fxNoise(p * 0.13 + 5.0), fxNoise(p * 0.12 + 25.0)) - 0.5);
    }
    float path = 0.0;
    for (int i = 0; i < 3; i++) {
      vec2 way = uWalks[i].zw - uWalks[i].xy;
      float off = distance(stray, uWalks[i].xy + way * clamp(dot(stray - uWalks[i].xy, way) / max(dot(way, way), 0.001), 0.0, 1.0));
      path = max(path, 1.0 - smoothstep(0.62, 1.05, off + 1.3 * ragged));
    }
    path *= open;
    // Every 9 by 9 slabs may have one mended part, with a size and a place of its own.
    vec2 block = floor(slab / 9.0);
    vec2 start = floor(vec2(fxHash(block + 2.0), fxHash(block + 6.0)) * 5.0);
    vec2 size = 2.0 + floor(vec2(fxHash(block + 11.0), fxHash(block + 15.0)) * 3.99);
    vec2 inside = slab - block * 9.0 - start;
    float deep = min(min(inside.x, inside.y), min(size.x - inside.x, size.y - inside.y));
    float mended = open * step(0.0, deep) * step(fxHash(block + 21.0), 0.42);
    float poured = mended * step(0.45, fxHash(block + 27.0));`;
const MENDED = (paint: string) => /* glsl */ `
    if (open > 0.0) {
      // Either cement without joints, or newer slabs that are paler than the rest.
      ${paint} = mix(${paint}, vec3(0.335, 0.325, 0.30) * (0.82 + 0.36 * fxCloud(p * 1.1 + 9.0)), 0.8 * poured);
      ${paint} *= 1.0 + 0.16 * (mended - poured);
      ${paint} *= 1.0 - 0.35 * near * mended * (1.0 - smoothstep(0.02, 0.06 + max(w.x, w.y), deep));
      // Dark from soles, and a little paler in the middle, where they have polished the stone.
      // Weaker at night, where it would look like a shadow.
      ${paint} *= 1.0 - mix(0.6, 0.42, uNight) * path * (1.0 - 0.22 * smoothstep(0.75, 1.0, path)) * (0.84 + 0.3 * fxCloud(p * 0.9 + 33.0));
    }`;

/** `p` is the spot on the ground in meters, or along and up on an upright side, and `near` fades fine detail out with distance. */
const PATTERNS = {
  asphalt: /* glsl */ `
    diffuseColor.rgb *= 0.80 + 0.36 * fxCloud(p * 0.13);
    float grit = dot(texture2D(uSurface, p * 0.29).rgb, vec3(0.333)) / 0.106;
    diffuseColor.rgb *= mix(1.0, clamp(grit, 0.3, 1.7), uLoaded * 0.75);
    groundRelief = (texture2D(uSurfaceRelief, p * 0.29).xy * 2.0 - 1.0) * near * uLoaded;
    float repair = smoothstep(0.70, 0.72, fxNoise(p * 0.11 + 31.0));
    diffuseColor.rgb *= 1.0 - 0.16 * repair;`,
  // Asphalt around tram rails 0.72 m from the middle: mended in pieces, with a groove for the wheels, rust, and oil from the cars.
  track: /* glsl */ `
    float side = abs(vAlong.y);
    // Strips along the rails are narrower than a pixel far away. There their average takes over.
    float strips = 1.0 - smoothstep(0.06, 0.4, max(w.x, w.y));
    float grit = dot(texture2D(uSurface, p * 0.29).rgb, vec3(0.333)) / 0.106;
    diffuseColor.rgb *= 0.78 + 0.4 * fxCloud(p * 0.4);
    diffuseColor.rgb *= mix(1.0, clamp(grit, 0.3, 1.7), uLoaded * 0.75);
    groundRelief = (texture2D(uSurfaceRelief, p * 0.29).xy * 2.0 - 1.0) * near * uLoaded;
    // Every few meters another piece was opened and closed again, on one side of a rail or between both.
    float zone = side < 0.72 ? 0.0 : sign(vAlong.y);
    float piece = vAlong.x / 4.3 + fxHash(vec2(zone, 4.0));
    float mended = fxHash(vec2(floor(piece), zone + 9.0));
    // Pieces fade out toward the middle between two tracks, where the other bed has its own.
    float patched = near * (1.0 - smoothstep(0.95, 1.45, vAlong.y));
    diffuseColor.rgb *= mix(0.98, 0.78 + 0.4 * mended, patched);
    float seam = min(fract(piece), 1.0 - fract(piece)) * 4.3;
    diffuseColor.rgb *= 1.0 - 0.45 * patched * (1.0 - smoothstep(0.012, 0.03 + w.x, seam + 0.02 * fxNoise(p * 6.0)));
    float oil = (1.0 - smoothstep(0.1, 0.62, side)) * (0.35 + 0.65 * smoothstep(0.35, 0.65, fxCloud(vec2(vAlong.x * 0.35, vAlong.y * 1.6))));
    diffuseColor.rgb *= 1.0 - 0.5 * mix(0.2, oil, strips);
    diffuseColor.rgb *= 1.0 - 0.4 * near * smoothstep(0.62, 0.86, fxCloud(vAlong * vec2(1.3, 2.6) + 20.0)) * (1.0 - smoothstep(0.4, 0.66, side));
    // Brake dust turns to rust beside the rails.
    float beside = abs(side - 0.72);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.095, 0.055), 0.6 * mix(0.15, 1.0 - smoothstep(0.04, 0.2, beside + 0.08 * fxNoise(p * 5.0)), strips));
    // The groove takes the share of the pixel that it fills. With hard edges it would break into dots beside the low rail.
    float px = max(fwidth(vAlong.y), 0.004);
    float groove = clamp((min(0.72 - side + px * 0.5, 0.092) - max(0.72 - side - px * 0.5, 0.0)) / px, 0.0, 1.0);
    diffuseColor.rgb *= 1.0 - 0.75 * near * groove;
    // Sand gathers along the outer edge. The other side lies in the middle between two tracks.
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.24, 0.2), 0.5 * mix(0.2, smoothstep(1.02, 1.36, -vAlong.y + 0.35 * (fxNoise(p * 1.3 + 7.0) - 0.5)), strips));`,
  paving: /* glsl */ `
    vec2 slab = p / 0.6;
    vec2 edge = abs(fract(slab) - 0.5);
    float joint = smoothstep(0.455, 0.49, max(edge.x, edge.y));${CROSSED}
    // Large stains would look like paths, so the square has weaker ones.
    diffuseColor.rgb *= 0.84 + 0.26 * mix(fxCloud(p * 0.3), 0.5, 0.6 * open);
    diffuseColor.rgb *= mix(1.0, (0.90 + 0.18 * fxHash(floor(slab))) * (1.0 - 0.32 * joint * (1.0 - 0.6 * path) * (1.0 - poured)), near);${MENDED('diffuseColor.rgb')}
    diffuseColor.rgb *= mix(1.0, clamp(dot(texture2D(uSurface, p * 0.37).rgb, vec3(0.333)) / 0.216, 0.5, 1.4), uLoaded * 0.55);
    diffuseColor.rgb *= 1.0 - 0.2 * near * (1.0 - poured) * step(0.955, fxHash(floor(slab) + 5.0));
    float calm = open;${TRODDEN}`,
  // Pink and cream bands across the sidewalk, as on Saad Zaghloul Street.
  striped: /* glsl */ `
    vec2 tile = vec2(vAlong.x / 0.3, vAlong.y / 0.3);
    vec2 edge = abs(fract(tile) - 0.5);
    float joint = smoothstep(0.43, 0.49, max(edge.x, edge.y));
    float band = step(0.5, fract(vAlong.x / 2.4));
    vec3 bands = mix(vec3(1.0, 0.95, 0.80), vec3(0.72, 0.54, 0.52), band);
    diffuseColor.rgb *= mix(vec3(0.86, 0.75, 0.66), bands, 1.0 - smoothstep(0.3, 0.9, max(w.x, w.y)));
    diffuseColor.rgb *= 0.84 + 0.26 * fxCloud(p * 0.3);
    diffuseColor.rgb *= mix(1.0, (0.92 + 0.14 * fxHash(floor(tile))) * (1.0 - 0.3 * joint), near);
    diffuseColor.rgb *= mix(1.0, clamp(dot(texture2D(uSurface, p * 0.37).rgb, vec3(0.333)) / 0.216, 0.5, 1.4), uLoaded * 0.6);
    diffuseColor.rgb *= 1.0 - 0.2 * near * step(0.955, fxHash(floor(tile) + 5.0));
    float calm = 0.0;${TRODDEN}`,
  // The Corniche: big red squares of pressed concrete between grey bands, along the shore.
  promenade: /* glsl */ `
    vec2 q = vec2(dot(p, uShore), dot(p, vec2(-uShore.y, uShore.x)));
    vec2 field = q / 4.6;
    vec2 rim = abs(fract(field) - 0.5);
    float band = smoothstep(0.42, 0.424 + max(w.x, w.y) * 0.3, max(rim.x, rim.y));
    vec2 brick = vec2(q.x / 0.5 + 0.5 * mod(floor(q.y / 0.25), 2.0), q.y / 0.25);
    vec2 gapB = abs(fract(brick) - 0.5);
    float line = max(smoothstep(0.45, 0.49, gapB.x), smoothstep(0.40, 0.48, gapB.y));
    vec3 red = vec3(0.36, 0.17, 0.135) * (0.8 + 0.36 * fxHash(floor(field))) * mix(1.0, (0.9 + 0.2 * fxHash(floor(brick))) * (1.0 - 0.3 * line), near);
    vec3 grey = vec3(0.40, 0.375, 0.335);
    diffuseColor.rgb = mix(red, grey, band) * (0.74 + 0.46 * fxCloud(p * 0.35));
    diffuseColor.rgb = mix(diffuseColor.rgb, grey * 0.9, 0.55 * smoothstep(0.55, 0.75, fxCloud(p * 0.7 + 3.0)));
    diffuseColor.rgb *= mix(1.0, clamp(dot(texture2D(uSurface, p * 0.37).rgb, vec3(0.333)) / 0.216, 0.5, 1.4), uLoaded * 0.6);`,
  square: /* glsl */ `
    vec2 slab = p / 1.2;
    vec2 rim = abs(fract(slab) - 0.5);
    float check = mod(floor(slab.x) + floor(slab.y), 2.0);
    diffuseColor.rgb *= 0.88 + 0.2 * fxCloud(p * 0.25);
    diffuseColor.rgb *= mix(1.0, (0.88 + 0.16 * check) * (1.0 - 0.25 * smoothstep(0.47, 0.49, max(rim.x, rim.y))), near);`,
  // Worn paving in the city, and plain earth far away.
  dust: /* glsl */ `
    diffuseColor.rgb *= 0.76 + 0.42 * fxCloud(p * 0.17);
    float city = step(uCity.x, p.x) * step(p.x, uCity.y) * step(uCity.z, p.y) * step(p.y, uCity.w);
    vec2 slab = p / 0.6;
    vec2 rim = abs(fract(slab) - 0.5);
    float gap = smoothstep(0.455, 0.49, max(rim.x, rim.y));
${CROSSED}
    vec3 worn = vec3(0.50, 0.455, 0.375) * (0.80 + 0.34 * mix(fxCloud(p * 0.3), 0.5, 0.6 * open));
    worn *= mix(1.0, (0.90 + 0.18 * fxHash(floor(slab))) * (1.0 - 0.32 * gap * (1.0 - 0.6 * path) * (1.0 - poured)), near);${MENDED('worn')}
    worn *= mix(1.0, clamp(dot(texture2D(uSurface, p * 0.37).rgb, vec3(0.333)) / 0.216, 0.5, 1.4), uLoaded * 0.55);
    diffuseColor.rgb = mix(diffuseColor.rgb * mix(1.0, 0.9 + 0.2 * fxNoise(p * 9.0), near), worn, city);`,
  grass: /* glsl */ `
    diffuseColor.rgb *= 0.66 + 0.58 * fxCloud(p * 0.4);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.35, 1.1, 0.7), smoothstep(0.55, 0.8, fxNoise(p * 0.2)) * 0.5);
    vec3 blades = texture2D(uSurface, p * 0.43).rgb / vec3(0.32, 0.235, 0.106);
    diffuseColor.rgb *= mix(vec3(1.0), clamp(blades, 0.35, 1.8), uLoaded * 0.8);
    ${PALE_AT_NIGHT}`,
};

const SURFACE = { asphalt: 'asphalt', track: 'asphalt', paving: 'plaster', striped: 'plaster', promenade: 'plaster', square: 'plaster', dust: 'plaster', grass: 'grass' } as const;

/** How rough each one is, and how much of its shine is left. Worn stone in the square is the smoothest. */
const FINISH: Record<keyof typeof PATTERNS, { roughness: number; sheen: number }> = {
  asphalt: { roughness: 0.9, sheen: 0.2 }, track: { roughness: 0.85, sheen: 0.3 }, paving: { roughness: 0.85, sheen: 0.4 }, striped: { roughness: 0.8, sheen: 0.4 },
  promenade: { roughness: 0.75, sheen: 0.5 }, square: { roughness: 0.75, sheen: 0.35 }, dust: { roughness: 0.95, sheen: 0.3 }, grass: { roughness: 1, sheen: 0.1 },
};

/** The city's edges as min x, max x, min z, max z. */
export const city = { value: new Vector4() };
/** The direction of the shore, for paving that follows it. */
export const shore = { value: new Vector2(1, 0) };
/** The open square at the station: its middle and how far it reaches. Without a station there is none. */
export const openSquare = { value: new Vector3(0, 0, 0.001) };
/** Where people cross that square, each from x, z to x, z. */
export const walks = { value: [new Vector4(), new Vector4(), new Vector4()] };

/** A plain color with a pattern drawn from the position on the map. */
export function groundMaterial(color: string, pattern: keyof typeof PATTERNS): MeshStandardMaterial {
  // These follow a line, so their geometry says how far along it each corner is.
  const measured = pattern === 'striped' || pattern === 'track';
  return change(surfaceOf({ color, ...FINISH[pattern] }), `ground-${pattern}`, (shader) => {
    Object.assign(shader.uniforms, {
      uLoaded: loaded, uSurface: surface(SURFACE[pattern]), uSurfaceRelief: surface('asphalt-relief'), uCity: city, uShore: shore, uSquare: openSquare, uWalks: walks, uNight: night,
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vGround;\nvarying vec2 vAlong;\nvarying vec3 vSide;${measured ? '\nattribute vec2 along;' : ''}`)
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
vec4 groundSpot = vec4(position, 1.0);
vAlong = ${measured ? 'along' : 'position.xz'};
#ifdef USE_INSTANCING
  groundSpot = instanceMatrix * groundSpot;
  vAlong *= vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[2].xyz));
#endif
vGround = (modelMatrix * groundSpot).xz;
// The sides of sidewalks stand upright. Seen from above they are a line, and a pattern would turn into streaks.
vec3 outward = vec3(0.0, 1.0, 0.0);
#ifndef USE_INSTANCING
  outward = normalize(mat3(modelMatrix) * normal);
#endif
vSide = abs(outward.y) > 0.5 ? vec3(0.0) : vec3(dot(vGround, vec2(-outward.z, outward.x)), (modelMatrix * groundSpot).y, 1.0);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vGround;\nvarying vec2 vAlong;\nvarying vec3 vSide;\nuniform float uLoaded;\nuniform float uNight;\nuniform vec4 uCity;\nuniform vec2 uShore;\nuniform vec3 uSquare;\nuniform vec4 uWalks[3];\nuniform sampler2D uSurface;\nuniform sampler2D uSurfaceRelief;\nvec2 groundRelief = vec2(0.0);\n${NOISE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\n{\nvec2 p = vSide.z > 0.5 ? vSide.xy : vGround;\nvec2 w = fwidth(p);\nfloat near = 1.0 - smoothstep(0.03, 0.2, max(w.x, w.y));\n${PATTERNS[pattern]}\n}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(groundRelief.x, 0.0, -groundRelief.y, 0.0)).xyz * 0.8);',
      );
  });
}
