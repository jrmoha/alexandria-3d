import {
  BoxGeometry, type BufferGeometry, Color, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute,
  Shape, SphereGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const fill = (geometry: BufferGeometry, name: string, value: number[]) => {
  const { count } = geometry.getAttribute('position');
  return geometry.setAttribute(name, new Float32BufferAttribute(Array.from({ length: count }, () => value).flat(), value.length));
};
const paint = (geometry: BufferGeometry, hex: string) => {
  const plain = geometry.index ? geometry.toNonIndexed() : geometry;
  plain.deleteAttribute('uv');
  return fill(plain, 'color', new Color(hex).toArray());
};
const box = (w: number, h: number, l: number, x: number, y: number, z: number, hex: string) =>
  paint(new BoxGeometry(w, h, l).translate(x, y, z), hex);
/** A side view in meters (forward, up), stretched across the car. */
const profile = (points: [number, number][], width: number, hex: string) => {
  const shape = new Shape();
  points.forEach(([z, y], i) => (i ? shape.lineTo(z, y) : shape.moveTo(z, y)));
  return paint(
    new ExtrudeGeometry(shape, { depth: width, bevelEnabled: false }).translate(0, 0, -width / 2).rotateY(-Math.PI / 2),
    hex,
  );
};

/** A small sedan facing +z. White parts take the color of each car. */
export function carGeometry(taxi: boolean): BufferGeometry {
  const [ends, middle, roof] = taxi ? ['#f0b400', '#17181b', '#17181b'] : ['#ffffff', '#ffffff', '#ffffff'];
  return mergeGeometries([
    profile([[0.95, 0.3], [2.05, 0.3], [2.05, 0.7], [1.9, 0.8], [0.95, 0.9]], 1.68, ends),
    profile([[-1.05, 0.3], [0.95, 0.3], [0.95, 0.9], [-1.05, 0.92]], 1.7, middle),
    profile([[-2.05, 0.35], [-1.05, 0.3], [-1.05, 0.92], [-2, 0.88]], 1.68, ends),
    profile([[-1.35, 0.9], [0.95, 0.9], [0.35, 1.38], [-0.95, 1.38]], 1.46, '#1b262d'),
    profile([[-1, 1.36], [0.4, 1.36], [0.3, 1.44], [-0.9, 1.44]], 1.4, roof),
    ...[-0.72, 0.72].map((x) => profile([[-0.28, 0.9], [-0.16, 0.9], [-0.16, 1.4], [-0.28, 1.4]], 0.06, roof).translate(x, 0, 0)),
    box(1.72, 0.14, 0.12, 0, 0.42, 2.06, '#3a3d40'),
    box(1.72, 0.14, 0.12, 0, 0.42, -2.06, '#3a3d40'),
    ...[-0.6, 0.6].flatMap((x) => [
      box(0.34, 0.16, 0.04, x, 0.63, 2.06, '#e6e6dc'), box(0.3, 0.16, 0.04, x, 0.68, -2.05, '#7d1712'),
    ]),
    ...(taxi ? [box(0.5, 0.16, 0.2, 0, 1.52, -0.2, '#f3efe0')] : []),
    ...[-0.78, 0.78].flatMap((x) => [-1.3, 1.3].flatMap((z) => [
      paint(new CylinderGeometry(0.31, 0.31, 0.2, 12).rotateZ(Math.PI / 2).translate(x, 0.31, z), '#141416'),
      paint(new CylinderGeometry(0.17, 0.17, 0.22, 8).rotateZ(Math.PI / 2).translate(x, 0.31, z), '#8c8f92'),
    ])),
  ]);
}

/** Head and tail lights that shine at night. */
export const carLights = () => mergeGeometries([-0.6, 0.6].flatMap((x) => [
  box(0.34, 0.16, 0.05, x, 0.63, 2.07, '#fff3cf'), box(0.3, 0.16, 0.05, x, 0.68, -2.06, '#ff2413'),
]));

/** `swing` is the limb's direction, and `pivot` the height it hangs from. */
const limb = (geometry: BufferGeometry, swing: number, pivot: number) => fill(fill(geometry, 'swing', [swing]), 'pivot', [pivot]);
const SKIN = '#cf9f78';

/** A walking person facing +z. White parts take the color of each person's clothes. */
export function personGeometry(robe: boolean): BufferGeometry {
  const ball = (r: number, y: number, z: number, hex: string) => limb(paint(new SphereGeometry(r, 8, 6).translate(0, y, z), hex), 0, 0);
  const side = (s: number) => [
    limb(box(0.09, 0.56, 0.1, s * 0.215, 1.12, 0, '#ffffff'), -s, 1.38),
    limb(box(0.07, 0.1, 0.08, s * 0.215, 0.8, 0, SKIN), -s, 1.38),
    limb(box(0.1, 0.07, 0.24, s * 0.09, 0.04, 0.04, '#221d1a'), s, 0.85),
  ];
  const clothes = robe
    ? [
        limb(paint(new CylinderGeometry(0.15, 0.27, 1.3, 9).translate(0, 0.75, 0), '#ffffff'), 0, 0),
        limb(paint(new ConeGeometry(0.24, 0.34, 9).translate(0, 1.4, -0.01), '#e9dcc8'), 0, 0),
        ball(0.135, 1.57, -0.02, '#e9dcc8'), ball(0.1, 1.56, 0.055, SKIN),
      ]
    : [
        ...[-1, 1].map((s) => limb(box(0.13, 0.8, 0.15, s * 0.09, 0.45, 0, '#2c3340'), s, 0.85)),
        limb(paint(new CylinderGeometry(0.2, 0.155, 0.6, 8).scale(1, 1, 0.68).translate(0, 1.13, 0), '#ffffff'), 0, 0),
        limb(paint(new CylinderGeometry(0.05, 0.06, 0.12, 6).translate(0, 1.46, 0), SKIN), 0, 0),
        ball(0.115, 1.58, 0, SKIN), ball(0.122, 1.61, -0.025, '#1c1512'),
      ];
  return mergeGeometries([...clothes, ...side(-1), ...side(1)]);
}

export const benchGeometry = () => mergeGeometries([
  ...[-0.17, 0, 0.17].map((z) => box(1.7, 0.05, 0.13, 0, 0.45, z, '#7b5230')),
  ...[0.66, 0.84].map((y) => box(1.7, 0.13, 0.04, 0, y, -0.27, '#7b5230')),
  ...[-0.7, 0.7].flatMap((x) => [box(0.07, 0.45, 0.42, x, 0.22, 0, '#2c302f'), box(0.06, 0.5, 0.05, x, 0.68, -0.24, '#2c302f')]),
]);

/** `wing` is how far a point is along a wing, for flapping. */
export function gullGeometry(): BufferGeometry {
  const body = fill(paint(new SphereGeometry(0.13, 7, 5).scale(1, 0.85, 2.4), '#f4f4f0'), 'wing', [0]);
  const wings = [-1, 1].map((s) => {
    const wing = paint(new BoxGeometry(0.62, 0.02, 0.2, 2, 1, 1).translate(s * 0.35, 0.03, 0), '#c3c9cc');
    const at = wing.getAttribute('position');
    return wing.setAttribute('wing', new Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => Math.abs(at.getX(i))), 1));
  });
  return mergeGeometries([body, ...wings]);
}
