import {
  BoxGeometry, type BufferGeometry, CanvasTexture, Color, CustomBlending, CylinderGeometry, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, LatheGeometry,
  type Material, OneFactor, PlaneGeometry, RepeatWrapping, Shape, SRGBColorSpace, Vector2, ZeroFactor,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { grimy } from '../grime.ts';
import { surfaceOf } from '../materials.ts';

/** Every part is modeled around a wall: x along it, y up, z out of it. */
export type PartKind =
  | 'frame' | 'roundFrame' | 'flatHead' | 'triangleHead' | 'archHead' | 'leaf' | 'bracket'
  | 'iron' | 'balusters' | 'crest' | 'scroll' | 'column' | 'gable' | 'cooler' | 'laundry'
  | 'lattice' | 'pointed' | 'roundel';

const box = (x0: number, x1: number, y0: number, y1: number, z: number) =>
  new BoxGeometry(x1 - x0, y1 - y0, z).translate((x0 + x1) / 2, (y0 + y1) / 2, z / 2);

function solid(points: [number, number][], depth: number): BufferGeometry {
  return new ExtrudeGeometry(new Shape(points.map(([x, y]) => new Vector2(x, y))), { depth, bevelEnabled: false });
}
const merge = (list: BufferGeometry[]) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));

/** Points on a circle's upper part, from angle a to b. */
const arc = (r: number, a: number, b: number, y: number, steps = 8): [number, number][] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = a + ((b - a) * i) / steps;
    return [Math.cos(t) * r, y + Math.sin(t) * r];
  });

// Window parts are sized for an opening 1 wide and 1 high, standing on y = 0.
const sill = [box(-0.66, 0.66, -0.07, -0.02, 0.2), box(-0.58, 0.58, -0.11, -0.07, 0.1)];
const frame = merge([box(-0.62, -0.5, -0.02, 1.06, 0.09), box(0.5, 0.62, -0.02, 1.06, 0.09), box(-0.62, 0.62, 1, 1.06, 0.09), ...sill]);
/** In a window 1.16 m by 2.4 m, half the width is about 0.24 of the height. */
const RISE = 0.24;
const roundFrame = merge([
  box(-0.62, -0.5, -0.02, 1 - RISE, 0.09), box(0.5, 0.62, -0.02, 1 - RISE, 0.09), ...sill,
  solid([...arc(0.62, 0, Math.PI, 0), ...arc(0.5, Math.PI, 0, 0)], 0.09).scale(1, RISE / 0.5, 1).translate(0, 1 - RISE, 0),
]);
// Frames with a head on top. The head is modeled in meters and fitted to a 2.4 m window.
const withHead = (list: BufferGeometry[]) => merge([frame.clone(), merge(list).scale(1, 1 / 2.4, 1).translate(0, 1, 0)]);
const consoles = [box(-0.66, -0.54, -0.22, 0.12, 0.14), box(0.54, 0.66, -0.22, 0.12, 0.14)];
const flatHead = withHead([box(-0.74, 0.74, 0.18, 0.26, 0.28), box(-0.68, 0.68, 0.1, 0.18, 0.18), ...consoles]);
const triangleHead = withHead([
  box(-0.74, 0.74, 0.12, 0.19, 0.24), ...consoles,
  solid([[-0.76, 0.19], [0.76, 0.19], [0, 0.56]], 0.1),
  solid([[-0.8, 0.19], [-0.66, 0.19], [0, 0.5], [0.66, 0.19], [0.8, 0.19], [0, 0.6]], 0.24),
]);
const archHead = withHead([
  box(-0.74, 0.74, 0.12, 0.18, 0.2), ...consoles,
  solid([...arc(0.76, 0, Math.PI, 0), ...arc(0.64, Math.PI, 0, 0)], 0.24).scale(1, 0.5, 1).translate(0, 0.18, 0),
]);
/** One shutter leaf, hinged at x = 0. */
const leaf = new BoxGeometry(1, 1, 0.045).translate(0.5, 0.5, 0).toNonIndexed();
/** An S-shaped support, 1 deep and 1 high, hanging below y = 0. */
const bracket = solid([[0, 0], [1, 0], [1, -0.16], [0.82, -0.3], [0.45, -0.42], [0.28, -0.7], [0.2, -1], [0, -1]], 0.16)
  .translate(0, 0, -0.08).rotateY(-Math.PI / 2);
const iron = new PlaneGeometry(1, 1).translate(0, 0.5, 0).toNonIndexed();
const baluster = new LatheGeometry(
  [[0.045, 0.1], [0.07, 0.22], [0.05, 0.42], [0.032, 0.6], [0.05, 0.76]].map(([r = 0, y = 0]) => new Vector2(r, y)), 6);
const balusters = merge([
  box(-0.5, 0.5, 0, 0.1, 0.16).translate(0, 0, -0.08), box(-0.5, 0.5, 0.76, 0.9, 0.2).translate(0, 0, -0.1),
  ...[-0.375, -0.125, 0.125, 0.375].map((x) => baluster.clone().translate(x, 0, 0)),
]);
/** A meter of stone rail with crossed bars. */
const lattice = merge([
  box(-0.5, 0.5, 0, 0.1, 0.16).translate(0, 0, -0.08), box(-0.5, 0.5, 0.78, 0.9, 0.2).translate(0, 0, -0.1),
  ...[-0.5, 0.42].map((x) => box(x, x + 0.08, 0.1, 0.78, 0.12).translate(0, 0, -0.06)),
  ...[-0.25, 0, 0.25].flatMap((x) => [-1, 1].map((s) => new BoxGeometry(0.055, 0.78, 0.07).rotateZ(s * 0.6).translate(x, 0.44, 0))),
]);
/** Half of a pointed arch, 1 wide and 1 high, from its foot to its tip. */
const POINT: [number, number][] = [[0.5, 0], [0.5, 0.52], [0.485, 0.62], [0.43, 0.73], [0.33, 0.83], [0.18, 0.905], [0.07, 0.94], [0, 1]];
const pointed = solid([
  ...POINT, ...POINT.slice(0, -1).toReversed().map(([x, y]): [number, number] => [-x, y]),
  ...POINT.slice(0, -1).map(([x, y]): [number, number] => [-x * 0.88, y * 0.95]), [0, 0.93], ...POINT.slice(0, -1).toReversed().map(([x, y]): [number, number] => [x * 0.88, y * 0.95]),
], 0.14);
const roundel = merge([
  new CylinderGeometry(0.5, 0.5, 0.1, 16).rotateX(Math.PI / 2).translate(0, 0, 0.05), new CylinderGeometry(0.2, 0.24, 0.18, 10).rotateX(Math.PI / 2).translate(0, 0, 0.09),
]);
const crest = solid([[-0.5, 0], [0.5, 0], [0.5, 0.35], [0.28, 0.5], [0.2, 0.75], [0, 1], [-0.2, 0.75], [-0.28, 0.5], [-0.5, 0.35]], 0.18)
  .translate(0, 0, -0.18);
const scroll = solid([
  [-1.3, 0], [1.3, 0], [1.2, 0.22], [0.85, 0.28], [0.6, 0.5], [0.42, 0.95], ...arc(0.36, 0, Math.PI, 1, 8), [-0.42, 0.95], [-0.6, 0.5],
  [-0.85, 0.28], [-1.2, 0.22],
], 0.24).translate(0, 0, -0.24);
const column = merge([
  new CylinderGeometry(0.42, 0.5, 0.86, 14).translate(0, 0.48, 0), new CylinderGeometry(0.68, 0.42, 0.09, 12).translate(0, 0.945, 0),
  box(-0.7, 0.7, 0, 0.05, 1.4).translate(0, 0, -0.7), box(-0.72, 0.72, 0.985, 1, 1.4).translate(0, 0, -0.7),
]);
const gable = merge([
  solid([[-0.5, 0], [0.5, 0], [0, 1]], 0.2), solid([[-0.53, 0], [-0.47, 0], [0, 0.88], [0.47, 0], [0.53, 0], [0, 1.08]], 0.7),
]).translate(0, 0, -0.1);

/** A small drawing repeated on a part. Skipped in tests, which have no canvas. */
export function drawing(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = globalThis.document?.createElement('canvas');
  const pen = canvas?.getContext('2d');
  if (!canvas || !pen) return null;
  canvas.width = width;
  canvas.height = height;
  draw(pen);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

const slats = drawing(64, 256, (c) => {
  c.fillStyle = '#e8e8e8';
  c.fillRect(0, 0, 64, 256);
  for (const [from, to] of [[12, 120], [136, 244]] as const) {
    for (let y = from; y < to; y += 9) {
      const shadow = c.createLinearGradient(0, y, 0, y + 9);
      shadow.addColorStop(0, '#ffffff');
      shadow.addColorStop(0.55, '#c4c4c4');
      shadow.addColorStop(1, '#6a6a6a');
      c.fillStyle = shadow;
      c.fillRect(8, y, 48, 9);
    }
  }
});

/** One meter of wrought iron: bars, with curls between them. */
const wrought = drawing(256, 256, (c) => {
  c.strokeStyle = '#ffffff';
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, 256, 14);
  c.fillRect(0, 60, 256, 7);
  c.fillRect(0, 236, 256, 10);
  c.lineWidth = 8;
  for (let x = 16; x < 256; x += 32) {
    c.beginPath();
    c.moveTo(x, 8);
    c.lineTo(x, 240);
    c.stroke();
  }
  c.lineWidth = 6;
  for (let x = 32; x < 256; x += 64) {
    for (const [y, r] of [[36, 15], [120, 17], [176, 17]] as const) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.stroke();
    }
  }
});

/** The front of an air conditioner: a round fan behind a grille. The left edge is plain metal for the other sides. */
const fan = drawing(256, 160, (c) => {
  c.fillStyle = '#f2f2ee';
  c.fillRect(0, 0, 256, 160);
  c.fillStyle = '#2d3133';
  c.beginPath();
  c.arc(104, 80, 62, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#a9adaa';
  c.lineWidth = 4;
  for (const r of [14, 28, 42, 56]) {
    c.beginPath();
    c.arc(104, 80, r, 0, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = '#b4b8b5';
  for (let y = 24; y < 140; y += 14) c.fillRect(190, y, 48, 5);
});
const coolerBody = new BoxGeometry(0.8, 0.52, 0.34).translate(0, 0, 0.17).toNonIndexed();
const coolerUv = coolerBody.getAttribute('uv');
for (let i = 0; i < coolerUv.count; i++) coolerUv.setXY(i, 0.02, 0.5);
const cooler = merge([
  coolerBody, new PlaneGeometry(0.78, 0.5).translate(0, 0, 0.345),
  ...[-0.3, 0.3].map((x) => {
    const leg = box(x - 0.02, x + 0.02, -0.32, -0.26, 0.4);
    const uv = leg.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.02, 0.5);
    return leg;
  }),
]);

/** One meter of washing on a line. */
const CLOTHES: [x: number, width: number, drop: number, color: string][] = [
  [-0.46, 0.2, 0.62, '#f1efe8'], [-0.24, 0.15, 0.44, '#7f98b5'], [-0.07, 0.2, 0.7, '#c98f84'], [0.15, 0.13, 0.4, '#f1efe8'], [0.3, 0.18, 0.56, '#5b6f63'],
];
const laundry = merge(CLOTHES.map(([x, width, drop, color], i) => {
  const cloth = new PlaneGeometry(width, drop, 2, 1).translate(x + width / 2, -drop / 2, 0).toNonIndexed();
  const spot = cloth.getAttribute('position');
  // The lower edge swings out a little.
  for (let k = 0; k < spot.count; k++) spot.setZ(k, spot.getY(k) * -0.12 * ((i % 3) - 0.6) + Math.sin(spot.getX(k) * 40) * 0.02);
  cloth.computeVertexNormals();
  const paint = new Color(color).toArray();
  return cloth.setAttribute('color', new Float32BufferAttribute(Array.from({ length: spot.count }, () => paint).flat(), 3));
}));

const stone = grimy(surfaceOf());
const wood = surfaceOf({ map: slats, roughness: 0.75, sheen: 0.1 });
const coolerMaterial = surfaceOf({ map: fan, roughness: 0.55 });
const cloth = surfaceOf({ vertexColors: true, side: DoubleSide, roughness: 1, sheen: 0 });
/**
 * A pixel is covered as far as the bars in it reach. Drawn or left out as a whole, thin bars would break up into dots far away.
 * The blending keeps the picture itself opaque there, or the page behind it would shine through.
 */
const metal = surfaceOf({
  roughness: 0.55, alphaMap: wrought, alphaToCoverage: true, side: DoubleSide,
  blending: CustomBlending, blendSrc: OneFactor, blendDst: ZeroFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
});
/** Without smoothed edges, as with ?scan= or on some devices, no pixel can be half covered, and the railings would be solid panels. */
metal.onBeforeRender = (renderer) => {
  if (!renderer.getContext().getContextAttributes()?.antialias) {
    metal.alphaToCoverage = false;
    metal.alphaTest = 0.35;
    metal.needsUpdate = true;
  }
  metal.onBeforeRender = () => {};
};

export const PARTS: Record<PartKind, { geometry: BufferGeometry; material: Material }> = {
  frame: { geometry: frame, material: stone },
  roundFrame: { geometry: roundFrame, material: stone },
  flatHead: { geometry: flatHead, material: stone },
  triangleHead: { geometry: triangleHead, material: stone },
  archHead: { geometry: archHead, material: stone },
  leaf: { geometry: leaf, material: wood },
  bracket: { geometry: bracket, material: stone },
  iron: { geometry: iron, material: metal },
  balusters: { geometry: balusters, material: stone },
  crest: { geometry: crest, material: stone },
  scroll: { geometry: scroll, material: stone },
  column: { geometry: column, material: stone },
  gable: { geometry: gable, material: stone },
  cooler: { geometry: cooler, material: coolerMaterial },
  laundry: { geometry: laundry, material: cloth },
  lattice: { geometry: lattice, material: stone },
  pointed: { geometry: pointed, material: stone },
  roundel: { geometry: roundel, material: stone },
};
