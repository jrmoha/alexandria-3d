import { useEffect, useMemo, useState } from 'react';
import {
  Color, DataTexture, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, MathUtils, Matrix4,
  MeshBasicMaterial, Object3D, PlaneGeometry, RedFormat,
} from 'three';
import { baseDirection, layoutRuns, splitRuns } from '../shared/scriptRuns.ts';
import { type Label, signColors } from './labels.ts';
import { night } from './night.ts';
import { FONTS, SPACE_EM } from './NameText.tsx';
import { ATLAS_WIDTH, BASELINE, EM, LINE, packNames, type Spot } from './signAtlas.ts';

type Printed = { texture: DataTexture; spots: Map<string, Spot>; widths: Map<string, number>; height: number };
const FAMILY = { arabic: 'sign-arabic', latin: 'sign-latin' };

/** All names in one picture. Only how much ink a pixel holds is kept, so it needs a quarter of the memory. */
async function print(names: readonly string[]): Promise<Printed> {
  const faces = await Promise.all((['arabic', 'latin'] as const).map((s) => new FontFace(FAMILY[s], `url(${FONTS[s].font})`).load()));
  for (const face of faces) document.fonts.add(face);
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  const font = (script: keyof typeof FAMILY) => `${EM}px ${FAMILY[script]}`;
  const laid = new Map(names.map((name) => {
    const runs = splitRuns(name);
    const direction = baseDirection(name);
    pen.direction = direction;
    const sizes = runs.map((run) => {
      pen.font = font(run.script);
      return pen.measureText(run.text).width / EM;
    });
    const total = sizes.reduce((a, b) => a + b, runs.filter((r) => r.spaceBefore).length * SPACE_EM);
    return [name, { runs, direction, total, xs: layoutRuns(runs, sizes, SPACE_EM, direction) }] as const;
  }));
  const widths = new Map([...laid].map(([name, { total }]) => [name, total]));
  const { spots, height } = packNames(widths);
  canvas.width = ATLAS_WIDTH;
  canvas.height = height;
  pen.fillStyle = '#fff';
  pen.textAlign = 'left';
  for (const [name, { runs, direction, xs }] of laid) {
    const { x, y, width } = spots.get(name)!;
    pen.direction = direction;
    runs.forEach((run, i) => {
      pen.font = font(run.script);
      pen.fillText(run.text, x + width / 2 + xs[i]! * EM, y + BASELINE);
    });
  }
  const pixels = pen.getImageData(0, 0, ATLAS_WIDTH, height).data;
  const ink = new Uint8Array(ATLAS_WIDTH * height);
  for (let i = 0; i < ink.length; i++) ink[i] = pixels[i * 4 + 3]!;
  const texture = new DataTexture(ink, ATLAS_WIDTH, height, RedFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return { texture, spots, widths, height };
}

/** Paint on the road has no light of its own. At night this much of its red, green and blue is left, warm like the lamps. */
const PAINT_AT_NIGHT = [0.16, 0.13, 0.095] as const;
/** Letters give their own light, and nearly black ones would look brown at night. Of those, this much is left. */
const DARK_INK_AT_NIGHT = 0.25;
const INK = { dark: 0.03, pale: 0.05 } as const;
/** The color of a name's sharp letters at this time of day. The printed ones get the same in their shader. */
export function colorAt(label: Label, dark: number): string {
  const color = new Color(textColor(label));
  if (label.kind === 'street') color.multiply(new Color(...PAINT_AT_NIGHT).lerp(new Color(1, 1, 1), 1 - dark));
  else {
    const pale = MathUtils.smoothstep(0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b, INK.dark, INK.pale);
    color.multiplyScalar(1 - (1 - DARK_INK_AT_NIGHT) * (1 - pale) * dark);
  }
  return `#${color.getHexString()}`;
}

function inkMaterial(texture: DataTexture) {
  const material = new MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.ink = { value: texture };
    shader.uniforms.uNight = night;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 spot;\nvarying vec2 vInk;\nflat varying float vLies;')
      // Only the names on roads lie flat.
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLies = step(0.9, abs(normalize(instanceMatrix[2].xyz).y));\nvInk = spot.xy + vec2(uv.x, 1.0 - uv.y) * spot.zw;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D ink;\nuniform float uNight;\nvarying vec2 vInk;\nflat varying float vLies;')
      .replace('#include <map_fragment>', 'diffuseColor.a *= texture2D(ink, vInk).r;\nif (diffuseColor.a < 0.02) discard;')
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(1.0), vec3(${PAINT_AT_NIGHT.join(', ')}), uNight * vLies);
float pale = smoothstep(${INK.dark}, ${INK.pale}, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
diffuseColor.rgb *= 1.0 - (1.0 - ${DARK_INK_AT_NIGHT}) * (1.0 - pale) * uNight * (1.0 - vLies);`);
  };
  return material;
}

/** Where a name goes, for each side it is read from. Used by the printed names and the sharp ones. */
export const facesOf = ({ kind }: Label) => (kind === 'blade' ? [0, Math.PI] : [0]);
export const inFront = ({ kind }: Label) => (kind === 'street' ? 0 : kind === 'blade' ? 0.045 : 0.13);
export const textColor = ({ id, kind }: Label) => (kind === 'street' ? '#f3efe4' : signColors(id)[1]);

function namesMesh(labels: readonly Label[], { texture, spots, widths, height }: Printed) {
  const items = labels.flatMap((label) => facesOf(label).map((face) => ({ label, face })));
  const geometry = new PlaneGeometry(1, 1);
  const spot = new Float32Array(items.length * 4);
  const mesh = new InstancedMesh(geometry, inkMaterial(texture), items.length);
  const [turned, sheet, color] = [new Object3D(), new Object3D(), new Color()];
  turned.add(sheet);
  turned.rotation.order = 'YXZ';
  const matrices = new Map<string, { index: number; matrix: Matrix4 }[]>();
  items.forEach(({ label, face }, i) => {
    const { x, y, width } = spots.get(label.name)!;
    spot.set([x / ATLAS_WIDTH, y / height, width / ATLAS_WIDTH, LINE / height], i * 4);
    const size = Math.min(label.size, label.maxWidth / Math.max(0.01, widths.get(label.name)!));
    turned.position.set(...label.at);
    turned.rotation.set(label.kind === 'street' ? -Math.PI / 2 : 0, label.turn + face, 0);
    sheet.position.set(0, -label.size * 0.28 + ((BASELINE - LINE / 2) / EM) * size, inFront(label));
    sheet.scale.set((width / EM) * size, (LINE / EM) * size, 1);
    turned.updateMatrixWorld(true);
    mesh.setMatrixAt(i, sheet.matrixWorld);
    mesh.setColorAt(i, color.set(textColor(label)));
    matrices.set(label.id, [...(matrices.get(label.id) ?? []), { index: i, matrix: sheet.matrixWorld.clone() }]);
  });
  geometry.setAttribute('spot', new InstancedBufferAttribute(spot, 4));
  mesh.name = 'names';
  mesh.computeBoundingSphere();
  mesh.renderOrder = 1;
  return { mesh, matrices };
}

const GONE = new Matrix4().makeScale(0, 0, 0);
function hide({ mesh, matrices }: ReturnType<typeof namesMesh>, ids: ReadonlySet<string>, hidden: boolean) {
  for (const id of ids) for (const { index, matrix } of matrices.get(id) ?? []) mesh.setMatrixAt(index, hidden ? GONE : matrix);
  mesh.instanceMatrix.needsUpdate = true;
}

/** Every sign and street name on the map in one draw call. `sharp` names are left out, because they are drawn as real text. */
export function PrintedNames({ labels, sharp }: { labels: Label[]; sharp: ReadonlySet<string> }) {
  const [printed, setPrinted] = useState<Printed | null>(null);
  useEffect(() => {
    let wanted = true;
    void print([...new Set(labels.map((l) => l.name))]).then((p) => wanted && setPrinted(p));
    return () => {
      wanted = false;
    };
  }, [labels]);
  const names = useMemo(() => (printed ? namesMesh(labels, printed) : null), [labels, printed]);
  useEffect(() => {
    if (!names) return;
    hide(names, sharp, true);
    return () => hide(names, sharp, false);
  }, [names, sharp]);
  return names && <primitive object={names.mesh} />;
}
