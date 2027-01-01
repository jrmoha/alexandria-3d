import { Color, MeshStandardMaterial, Texture } from 'three';
import { HALLWAY, LIT_ROOM, MIRROR, NOISE, SKY, WORN_PAINT } from '../glsl.ts';
import { roofs } from '../roofs.ts';
import { sky } from '../skyLight.ts';
import { COLUMNS, ROOM_ROWS, ROWS, SHELVES, shopAtlas } from './atlas.ts';
import { FLAT, ROOMS, SHOP_KINDS } from './kinds.ts';
import { DARK, TONES } from './lit.ts';
import { BOTTOMS, CLOTHS, DRAWN, FIGURES, GOWNS } from './outfits.ts';

const glsl = (color: readonly number[]) => `vec3(${color.map((c) => c.toFixed(3)).join(', ')})`;

/**
 * A shop window on a flat rectangle. The room behind the glass is worked out for every pixel from the
 * direction you look in, so it has depth without any extra shapes.
 * `shop` holds the kind, the seed, and the size in meters. `front` is 1 with a metal door between two
 * display windows or 2 with one on each side, and then 1 on the upper floor of a tall shop, and
 * the look of its clothes.
 */
export function createShopMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ roughness: 0.65, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const atlas = { value: shopAtlas() ?? new Texture() };
  const paints = (list: readonly string[]) => ({ value: list.map((hex) => new Color(hex)) });
  const clothes = { uCloths: paints(CLOTHS), uGowns: paints(GOWNS), uBottoms: paints(BOTTOMS), uSkin: { value: new Color('#d9cdbb') } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { ...sky, ...roofs, uAtlas: atlas, ...clothes });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 shop;
attribute vec3 front;
flat varying vec4 vShop;
flat varying vec3 vFront;
varying vec2 vPane;
varying vec3 vLookIn;
flat varying vec3 vAcross;
flat varying vec3 vOutward;`)
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
vShop = shop;
vFront = front;
vPane = vec2(position.x, position.y) * shop.zw;
vec3 spot = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz - cameraPosition;
vAcross = normalize(instanceMatrix[0].xyz);
vOutward = normalize(instanceMatrix[2].xyz);
vLookIn = vec3(dot(spot, normalize(instanceMatrix[0].xyz)), spot.y, dot(spot, normalize(instanceMatrix[2].xyz)));`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
flat varying vec4 vShop;
flat varying vec3 vFront;
varying vec2 vPane;
varying vec3 vLookIn;
flat varying vec3 vAcross;
flat varying vec3 vOutward;
uniform sampler2D uAtlas;
uniform vec3 uCloths[${CLOTHS.length}], uGowns[${GOWNS.length}], uBottoms[${BOTTOMS.length}], uSkin;
vec3 shopLight = vec3(0.0);
float clear = 0.0;
${NOISE}
${WORN_PAINT}
${HALLWAY}
${SKY}
${MIRROR}
${LIT_ROOM}
// How much of a pixel, wide across, bars cover that come every gap and start at first.
float barsAt(float at, float first, float gap, float thick, float wide) {
  float inside = thick * 0.5 - abs(mod(at - first, gap) - thick * 0.5);
  float other = thick * 0.5 - abs(mod(at - first, gap) - gap - thick * 0.5);
  float sharp = clamp(max(inside, other) / max(wide, 1.0) + 0.5, 0.0, 1.0);
  return mix(sharp, thick / gap, smoothstep(0.35, 0.8, wide / gap));
}
const float ROOM = 2.6;
const vec3 SHELVES[${ROOMS.length}] = vec3[](${ROOMS.map((room) => glsl(SHELVES[room] ?? [0, 0, 0])).join(', ')});
vec4 drawn(vec2 at, float kind, float row, vec2 dx, vec2 dy) {
  vec2 cell = vec2(mod(kind, ${COLUMNS}.0), floor(kind / ${COLUMNS}.0) + row);
  vec2 uv = (cell + vec2(1.0, 0.0) * clamp(at.x, 0.01, 0.99) + vec2(0.0, 1.0) * clamp(1.0 - at.y, 0.01, 0.99)) / vec2(${COLUMNS}.0, ${ROWS}.0);
  uv.y = 1.0 - uv.y;
  vec2 cells = vec2(${COLUMNS}.0, ${ROWS}.0);
  return textureGrad(uAtlas, uv, dx / cells, dy / cells);
}
// The wall of any other shop. Every look has its shelves in another order and moved along, or the whole wall the other way around, and its
// own wood or paint. "stock" in outfits.ts says which looks show the same.
vec3 stocked(vec2 at, float kind, float look, float colors, vec2 dx, vec2 dy) {
  vec3 shelves = SHELVES[int(kind + 0.5)];
  float down = (1.0 - at.y) * 512.0;
  // A shelf goes from the bottom of the board above it to the bottom of its own.
  float row = floor((down - shelves.x - 18.0) / max(shelves.y, 1.0)) + 1.0;
  if (shelves.z > 0.5) {
    if (row >= 0.0 && row < shelves.z) {
      float other = mod(row * (mod(look, 2.0) < 0.5 ? 1.0 : shelves.z - 1.0) + look, shelves.z);
      at.y -= (other - row) * shelves.y / 512.0;
      at.x = fract(at.x + look * 0.382 + row * 0.27 * look);
    }
  } else if (mod(look, 2.0) > 0.5) at.x = 1.0 - at.x;
  vec3 wall = drawn(at, kind, 0.0, dx, dy).rgb;
  float strong = max(wall.r, max(wall.g, wall.b));
  float plain = 1.0 - smoothstep(0.35, 0.6, 1.0 - min(wall.r, min(wall.g, wall.b)) / max(strong, 0.001));
  float coat = mod(floor(colors / 2.0), 4.0);
  vec3 paint = coat < 0.5 ? vec3(1.0) : coat < 1.5 ? vec3(0.86, 0.62, 0.40) : coat < 2.5 ? vec3(0.62, 0.74, 0.80) : vec3(0.74, 0.80, 0.66);
  // A tint hardly shows on the dark wood of a café, so its panels are painted over: cream, blue or green.
  // Cups are brighter than the wood, and keep their color. So do the pastries in their glass case, whose place is in atlas.ts.
  if (abs(kind - ${SHOP_KINDS.indexOf('cafe')}.0) < 0.5 && coat > 0.5) {
    float pastry = step(abs(at.x * 512.0 - 365.0), 85.0) * step(abs(down - 300.0), 30.0);
    vec3 panel = coat < 1.5 ? vec3(5.2, 4.7, 3.7) : coat < 2.5 ? vec3(1.3, 2.3, 2.9) : vec3(1.3, 2.2, 1.5);
    return mix(wall, min(dot(wall, vec3(0.3, 0.5, 0.2)) * panel, 0.8), 0.9 * (1.0 - plain) * (1.0 - pastry) * (1.0 - smoothstep(0.2, 0.25, strong)));
  }
  // A pharmacy stays white.
  return wall * mix(vec3(1.0), paint, plain * (abs(kind - ${SHOP_KINDS.indexOf('pharmacy')}.0) < 0.5 ? 0.25 : 1.0));
}
// The wall behind the figures. Every look moves the racks along, dyes the clothes on them, and may swap one rack of a clothes shop for
// shelves with folded clothes, so that shops beside each other differ. The numbers are places in the drawing, see atlas.ts.
vec3 racks(vec2 at, float kind, float look, float colors, bool folds, vec2 dx, vec2 dy) {
  float down = (1.0 - at.y) * 512.0;
  float upper = folds ? step(down, 268.0) : 0.0;
  at.x = fract(at.x + look * 0.382 + upper * 0.31);
  vec3 wall = drawn(at, kind, 0.0, dx, dy).rgb;
  // Only what has a color of its own is dyed, not the wall.
  float strong = max(wall.r, max(wall.g, wall.b));
  float dyed = smoothstep(0.35, 0.6, 1.0 - min(wall.r, min(wall.g, wall.b)) / max(strong, 0.001));
  float dye = mod(floor(colors / 3.0), 3.0);
  vec3 other = dye < 1.5 ? wall.gbr : wall.brg;
  // A little grayer, or red cloth would come out as a glaring violet.
  if (dye > 0.5) wall = mix(wall, mix(vec3(dot(other, vec3(0.3, 0.5, 0.2))), other, 0.62), dyed);
  float place = (down - (upper > 0.5 ? 64.0 : 280.0)) / 63.0;
  if (!folds || abs(mod(look, 3.0) - 1.0 - upper) > 0.5 || place < 0.0 || place > 3.0) return wall;
  vec2 cell = vec2(floor(at.x * 7.0), floor(place));
  vec2 in2 = vec2(fract(at.x * 7.0), 1.0 - fract(place));
  float high = 0.5 + 0.4 * fxHash(cell + look * 3.1);
  vec3 cloth = uCloths[int(mod(look + cell.x * 5.0 + cell.y * 7.0, ${CLOTHS.length}.0) + 0.5)];
  float fold = in2.y * 7.0;
  cloth *= 0.8 + 0.35 * fxHash(vec2(floor(fold), cell.x + cell.y * 9.0));
  cloth *= 1.0 - 0.4 * step(0.8, fract(fold));
  vec3 shelf = mix(vec3(0.55, 0.51, 0.43), cloth, step(abs(in2.x - 0.5), 0.43) * step(in2.y, high));
  shelf = mix(shelf, vec3(0.30, 0.24, 0.17), step(in2.y, 0.07));
  // Far away the folds would flicker, so a stack becomes one color.
  float blur = smoothstep(0.12, 0.5, (abs(dx.y) + abs(dy.y)) * 512.0 / 63.0);
  return mix(shelf, mix(vec3(0.42, 0.39, 0.33), uCloths[int(mod(look + cell.x * 5.0 + cell.y * 7.0, ${CLOTHS.length}.0) + 0.5)], 0.6), blur);
}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
{
  float kind = floor(vShop.x + 0.5);
  float seed = vShop.y;
  // Two numbers in one, see Shops.tsx.
  float colors = floor((vFront.z + 0.5) / ${CLOTHS.length}.0);
  float look = vFront.z - colors * ${CLOTHS.length}.0;
  vec2 size = vShop.zw;
  vec2 px = fwidth(vPane);
  float near = 1.0 - smoothstep(0.02, 0.08, max(px.x, px.y));
  vec3 paint = wornPaint(diffuseColor.rgb, vPane + vec2(seed * 40.0, 0.0), vPane.y + vFront.y * 9.0);
  // Shutters and barred windows are as clean as the ones upstairs.
  if (kind > ${SHOP_KINDS.indexOf(FLAT[0])}.0 - 0.5) paint = mix(diffuseColor.rgb, paint, 0.3);
  if (kind > ${SHOP_KINDS.indexOf(FLAT[0])}.0 - 0.5) {
    vec2 at = vPane / size + vec2(0.5, 0.0);
    vec4 door = drawn(at, kind - ${SHOP_KINDS.indexOf(FLAT[0])}.0, ${ROOM_ROWS * 2}.0, dFdx(at), dFdy(at));
    if (door.a < 0.5) discard;
    if (kind > ${SHOP_KINDS.indexOf('shutters')}.0 - 0.5) door.rgb *= paint * 1.25;
    diffuseColor.rgb = door.rgb / door.a * (0.75 + 0.4 * fxCloud(vPane * 1.4 + seed * 30.0)) * (0.78 + 0.22 * smoothstep(0.0, 1.4, vPane.y));
    if (abs(kind - ${SHOP_KINDS.indexOf('barred')}.0) < 0.5 && fract(seed * 11.0) < 0.36) {
      // Someone is home: light behind the two casements, with the bars dark in front, as drawn in atlas.ts.
      vec2 dot2 = vec2(at.x, 1.0 - at.y) * 512.0;
      float glass = step(abs(abs(dot2.x - 256.0) - 120.0), 110.0) * step(22.0, dot2.y) * step(dot2.y, 490.0) * (1.0 - step(168.0, dot2.y) * step(dot2.y, 182.0));
      vec2 wide = fwidth(dot2);
      float bars = max(barsAt(dot2.x, 14.0, 53.0, 13.0, wide.x), barsAt(dot2.y, 26.0, 150.0, 15.0, wide.y));
      float seen = glass * (1.0 - bars) * litRoom(at, fract(seed * 7.0));
      shopLight = mix(vec3(1.0, 0.42, 0.10), vec3(1.0, 0.62, 0.24), fract(seed * 5.0)) * seen * (0.7 + 0.3 * at.y) * uNight * 0.42;
    }
  } else if (kind > ${SHOP_KINDS.indexOf('entry')}.0 - 0.5) {
    // The way up to the flats: double wooden doors with an iron fan light, in a stone surround.
    float half2 = min(0.85, size.x * 0.36);
    float top = min(2.5, size.y - 0.5);
    float rise = length(vec2(vPane.x, max(0.0, vPane.y - top) * 1.6)) ;
    float inDoor = 1.0 - smoothstep(half2, half2 + px.x, max(abs(vPane.x), rise * step(top, vPane.y)));
    float stone = 1.0 - smoothstep(half2 + 0.2, half2 + 0.2 + px.x, max(abs(vPane.x), rise * step(top, vPane.y)));
    vec3 wood = seed < 0.35 ? vec3(0.11, 0.055, 0.028) : seed < 0.7 ? vec3(0.045, 0.085, 0.06) : vec3(0.15, 0.10, 0.06);
    vec2 leaf = vec2(abs(vPane.x) / half2, vPane.y / 2.2);
    vec2 panel = abs(fract(vec2(leaf.x, leaf.y * 3.0)) - 0.5);
    float inset = smoothstep(0.36, 0.33, max(panel.x, panel.y));
    wood *= 1.0 - 0.3 * inset * near;
    wood *= 1.0 - 0.7 * (1.0 - smoothstep(0.012, 0.012 + px.x, abs(vPane.x)));
    float fanLight = smoothstep(2.2, 2.2 + px.y, vPane.y);
    float spokes = smoothstep(0.75, 0.95, abs(sin(atan(vPane.x, vPane.y - 2.2) * 7.0)));
    if (stone < 0.5) discard;
    vec3 light = mix(vec3(0.05, 0.06, 0.065), wood, spokes);
    float brass = 1.0 - smoothstep(0.03, 0.03 + px.x, length(vec2(abs(vPane.x) - 0.11, vPane.y - 1.1)));
    vec3 doors = mix(mix(wood, light, fanLight), vec3(0.45, 0.32, 0.12), brass);
    diffuseColor.rgb = paint * (0.86 + 0.26 * fxCloud(vPane * 0.8 + seed * 20.0));
    diffuseColor.rgb = mix(diffuseColor.rgb, doors, inDoor);
    diffuseColor.rgb *= 1.0 - 0.45 * inDoor * smoothstep(half2 - 0.14, half2, abs(vPane.x));
    shopLight = vec3(1.0, 0.55, 0.2) * inDoor * fanLight * (1.0 - spokes) * hallway(vec2(0.5 + 0.5 * vPane.x / half2, clamp((vPane.y - 2.2) / 0.9, 0.0, 1.0)), fract(seed * 17.0)) * uNight * 0.45;
  } else if (kind > ${SHOP_KINDS.indexOf('closed')}.0 - 0.5) {
    // A metal door, rolled down: ribs, dirt near the street, and a rail at the bottom.
    float rib = 0.5 + 0.5 * sin(vPane.y * 62.0);
    diffuseColor.rgb *= mix(0.80, 0.58 + 0.44 * rib, near);
    diffuseColor.rgb *= 0.70 + 0.5 * fxCloud(vPane * 1.3 + seed * 40.0);
    diffuseColor.rgb *= 0.72 + 0.28 * smoothstep(0.0, 0.9, vPane.y);
    diffuseColor.rgb *= 1.0 - 0.45 * (1.0 - smoothstep(0.07, 0.07 + px.y, vPane.y));
    diffuseColor.rgb *= 1.0 - 0.4 * smoothstep(size.y - 0.5, size.y, vPane.y);
  } else {
    vec3 dir = normalize(vLookIn);
    // Never exactly level or straight ahead, and always with its own sign, or the ceiling would show as a line at eye height.
    vec2 slope = max(abs(dir.xy), 1e-4) * (step(0.0, dir.xy) * 2.0 - 1.0);
    float into = max(0.02, -dir.z);
    float times = max(1.0, floor(size.x / ${DRAWN} + 0.5));
    vec2 unit = vec2(size.x / times, size.y);
    vec2 dx = dFdx(vPane) / unit;
    vec2 dy = dFdy(vPane) / unit;
    // Where the line of sight meets the back wall, a side wall, the floor or the ceiling.
    float toBack = ROOM / into;
    float toSide = ((slope.x > 0.0 ? size.x * 0.5 : -size.x * 0.5) - vPane.x) / slope.x;
    float toFlat = ((slope.y > 0.0 ? size.y : 0.0) - vPane.y) / slope.y;
    float t = min(toBack, min(toSide, toFlat));
    vec3 hit = vec3(vPane, 0.0) + dir * t;
    float deep = -hit.z / ROOM;
    float gowns = 1.0 - step(0.5, abs(kind - ${SHOP_KINDS.indexOf('gowns')}.0));
    bool folds = abs(kind - ${SHOP_KINDS.indexOf('clothes')}.0) < 0.5;
    bool worn = folds || gowns > 0.5;
    vec3 wallTone = drawn(vec2(0.5, 0.985), kind, 0.0, vec2(0.02), vec2(0.02)).rgb;
    vec3 room;
    if (t == toBack || t == toSide) {
      bool back = t == toBack;
      vec2 at = vec2(fract(back ? (hit.x / size.x + 0.5) * times : deep * 0.8), hit.y / size.y);
      float wide = back ? 1.6 : 2.5;
      room = (worn ? racks(at, kind, look, colors, folds, dx * wide, dy * wide) : stocked(at, kind, look, colors, dx * wide, dy * wide)) * (back ? 1.0 : 0.62);
    }
    else if (slope.y > 0.0) room = mix(vec3(0.55), vec3(1.5, 1.4, 1.2), step(abs(fract(hit.x / unit.x + 0.5 * times) - 0.5) * unit.x, 0.22) * step(abs(deep - 0.5), 0.28));
    else {
      vec2 tile = vec2(hit.x, hit.z) / 0.45;
      room = mix(vec3(0.42, 0.38, 0.32), vec3(0.30, 0.27, 0.23), mod(floor(tile.x) + floor(tile.y), 2.0) * near);
    }
    room *= mix(1.0, 0.62, deep) * (0.85 + 0.3 * seed);
    vec3 empty = room;
    // The things right behind the glass.
    vec2 shown = vPane + dir.xy * (0.42 / into);
    float inRoom = step(abs(shown.x), size.x * 0.5) * step(0.0, shown.y) * step(shown.y, size.y);
    float across = (shown.x / size.x + 0.5) * times;
    float flip = fract(seed * 5.0 + floor(across) * 0.5) > 0.5 ? -1.0 : 1.0;
    if (!worn) flip = mod(floor(across) + look, 2.0) > 0.5 ? -1.0 : 1.0;
    vec4 goods = drawn(vec2(flip * (fract(across) - 0.5) + 0.5, shown.y / size.y), kind, ${ROOM_ROWS}.0, dx * 1.1, dy * 1.1);
    vec3 ware = goods.rgb / max(goods.a, 0.01);
    if (abs(kind - ${SHOP_KINDS.indexOf('shoes')}.0) < 0.5 || abs(kind - ${SHOP_KINDS.indexOf('bags')}.0) < 0.5) {
      // Darker or paler leather, on the same stands.
      float leather = smoothstep(0.45, 0.7, 1.0 - min(ware.r, min(ware.g, ware.b)) / max(max(ware.r, max(ware.g, ware.b)), 0.001));
      float turn = mod(look, 3.0);
      ware *= mix(1.0, turn < 0.5 ? 1.0 : turn < 1.5 ? 0.3 : 1.9, leather);
    }
    if (worn) {
      // Every figure is picked on its own, and dressed as in outfits.ts. The drawing says which part it is: red is the top or the dress,
      // green what is worn below, and blue the figure itself.
      float place = clamp(floor(across * ${FIGURES}.0), 0.0, times * ${FIGURES}.0 - 1.0);
      float shape = mod(place + look, ${FIGURES}.0);
      goods = drawn(vec2((shape + clamp(across * ${FIGURES}.0 - place, 0.0, 1.0)) / ${FIGURES}.0, shown.y / size.y), kind, ${ROOM_ROWS}.0, dx * 1.1, dy * 1.1);
      vec3 part = goods.rgb / max(goods.a, 0.01);
      int top = int(mod(look + place * 5.0, ${CLOTHS.length}.0) + 0.5);
      int bottom = int(mod(place + look, ${BOTTOMS.length}.0) + 0.5);
      ware = (gowns > 0.5 ? uGowns[top] : uCloths[top]) * part.r + (gowns > 0.5 ? vec3(0.8) : uBottoms[bottom]) * part.g + uSkin * part.b;
    }
    room = mix(room, ware * 0.92, goods.a * inRoom);

    // Panels of about a meter: windows on a painted base, and one door.
    float panels = max(2.0, floor(size.x / 1.05 + 0.5));
    float part = (vPane.x / size.x + 0.5) * panels;
    float doorAt = floor(panels * 0.5) + (panels > 3.5 ? 0.0 : (seed > 0.5 ? floor(panels * 0.5) : -floor(panels * 0.5)));
    float door = abs(floor(part) - clamp(doorAt, 0.0, panels - 1.0)) < 0.5 ? 1.0 - vFront.y : 0.0;
    float edge = min(fract(part), 1.0 - fract(part)) * size.x / panels;
    float bar = 1.0 - smoothstep(0.035, 0.035 + px.x, edge);
    float over = size.y * mix(0.8, 2.0, vFront.y);
    bar = max(bar, 1.0 - smoothstep(0.03, 0.03 + px.y, abs(vPane.y - over)));
    bar = max(bar, smoothstep(size.y - 0.07, size.y - 0.07 + px.y, vPane.y));
    float base = 1.0 - smoothstep(mix(0.42, 0.1, door), mix(0.42, 0.1, door) + px.y, vPane.y);
    float handle = door * (1.0 - smoothstep(0.02, 0.02 + px.x, abs(edge - 0.12))) * step(0.5, seed > 0.5 ? fract(part) : 1.0 - fract(part)) * step(0.9, vPane.y) * step(vPane.y, 1.35);
    float solid = max(max(bar, base), handle);
    float groove = 1.0 - 0.3 * base * (1.0 - bar) * smoothstep(0.05, 0.02, abs(edge - 0.1)) * near;

    // Glass mirrors more of the sky and street when seen from the side.
    float mirror = 0.05 + 0.5 * pow(1.0 - into, 3.0);
    float streak = smoothstep(0.42, 0.5, fract((vPane.x + vPane.y * 0.6) * 0.33 + seed)) * smoothstep(0.75, 0.6, fract((vPane.x + vPane.y * 0.6) * 0.33 + seed));
    // Out again from the glass, turned from the shop's own directions to the map's.
    vec3 pane = cameraPosition + vAcross * vLookIn.x + vec3(0.0, vLookIn.y, 0.0) + vOutward * vLookIn.z;
    vec3 sky = mirrored(pane, vOutward, vAcross * dir.x + vec3(0.0, dir.y, 0.0) - vOutward * dir.z);
    float open = step(0.72, fract(seed * 7.0));
    float lit = mix(step(${DARK}, fract(seed * 13.0)) * 0.62, 0.36, 1.0 - uNight);
    vec3 tone = mix(vec3(1.0), mix(${glsl(TONES[0])}, ${glsl(TONES[1])}, fract(seed * 23.0)), uNight);
    room *= tone;
    // Light from the street reaches into a closed shop: the things in the window get most of it, the back wall little.
    float fromStreet = 0.055 * (1.0 - 0.6 * mix(deep, 0.1, goods.a * inRoom));
    vec3 seen = mix(room * max(lit, fromStreet), sky * 0.55, (mirror + streak * 0.05) * (1.0 - 0.7 * uNight));
    // A metal door between the display windows, rolled down all the way or half way.
    float inner = 1.0 - smoothstep(size.x * 0.21, size.x * 0.21 + px.x, abs(vPane.x));
    float middle = vFront.x > 1.5 ? 1.0 - inner : vFront.x * inner;
    float low = vFront.x > 1.5 || fract(seed * 17.0) > 0.45 ? 0.0 : 1.7;
    float rolledDown = middle * smoothstep(low, low + px.y, vPane.y);
    float ribs = 0.5 + 0.5 * sin(vPane.y * 62.0);
    vec3 metal = (vFront.x > 1.5 ? vec3(0.05, 0.07, 0.15) : vec3(0.30, 0.32, 0.33)) * mix(0.8, 0.58 + 0.44 * ribs, near) * (0.72 + 0.5 * fxCloud(vPane * 1.3 + seed * 40.0));
    metal *= 1.0 - 0.5 * (1.0 - smoothstep(0.06, 0.06 + px.y, abs(vPane.y - low - 0.03)));
    // Under a half-open one you look straight into the shop, in the same light as the windows, between the smooth rails it runs in. Nothing
    // stands in the way. A closed shop is black in there.
    float under = middle * step(0.5, low) * (1.0 - rolledDown);
    float rails = step(0.5, vFront.x) * step(0.5, low) * (1.0 - smoothstep(0.045, 0.045 + px.x, abs(abs(vPane.x) - size.x * 0.21)));
    solid = max(mix(solid * (1.0 - middle), 1.0, rolledDown), rails);
    // By day the street is brighter than the shop, so the opening is darker than the glass, and darkest right under the door.
    float gloom = mix(0.22 + 0.3 * smoothstep(0.0, 1.1, low - vPane.y), 1.0, uNight);
    seen = mix(seen, empty * tone * max(lit, 0.002) * gloom, under);
    shopLight = seen * (1.0 - solid);
    clear = 1.0 - solid;
    // Dust on the glass, most of it low down. An open doorway has no glass.
    float film = clear * (1.0 - under) * (0.04 + 0.2 * (1.0 - smoothstep(0.4, 1.4, vPane.y + vFront.y * 9.0))) * smoothstep(0.25, 0.75, fxCloud(vPane * 1.7 + seed * 50.0));
    shopLight = mix(shopLight, vec3(0.34, 0.31, 0.26) * mix(0.55, 0.05, uNight), film);
    // The opening is set back, so its top and sides are in shade.
    shopLight *= 1.0 - 0.45 * smoothstep(size.y - 0.55, size.y, vPane.y);
    diffuseColor.rgb = paint * solid * groove * (0.8 + 0.3 * fxCloud(vPane * 2.0 + seed * 30.0)) * (handle > 0.5 ? 2.0 : 1.0);
    diffuseColor.rgb = mix(mix(diffuseColor.rgb, metal, rolledDown), vec3(0.22, 0.23, 0.24), rails);
  }
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughness, 0.12, clear);')
      // The glass has its mirror image in shopLight already, and a shop front stands deep in the street's shade.
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nradiance *= 0.08 * (1.0 - clear);')
      // Dusty old paint hardly shines, and on dark wood any shine would look like fading.
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= mix(0.08, 1.0, clear);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += shopLight;');
  };
  material.customProgramCacheKey = () => 'shop';
  return material;
}
