import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BatchedMesh } from 'three';
import { Boxes } from '../Boxes.tsx';
import { HIGH } from '../Near.tsx';
import { FINE_LAYER } from '../sunShadows.ts';
import { batch, loadShapes, merged, type Shapes, type Version } from './pieces.ts';
import { Kit } from './Kit.tsx';
import { oldParts, standIn } from './standIn.ts';
import type { Piece } from './street.ts';

/** Closer than this a piece is drawn in full. It gets simple again a little farther away, so it doesn't flip back and forth. */
const CLOSE = 20;
/** Farther than this, the gaps between slats are thinner than a pixel and would turn into waves. */
const CLOSE_SHUTTERS = 13;
const EXTRA = 2;
/** Farther than this, the frame around the slats and the bars of a railing are thinner than half a pixel, and shutters and balconies are drawn without them. */
const FAR = 120;

/** The files are only loaded once someone is this close to a piece, because they are more than half of the whole download. Less than the 68 m from where the map opens to Omar Effendi. */
export const LOAD_FROM = 65;

/** The dressed fronts of the streets with the building kit: one draw call, and one for their shadows. Boxes and older parts until the files are there. */
export function StreetKit({ pieces }: { pieces: Piece[] }) {
  const [boxes, parts] = useMemo(() => [pieces.flatMap(standIn), pieces.flatMap(oldParts)], [pieces]);
  const [wanted, setWanted] = useState(false);
  const [shapes, setShapes] = useState<Shapes | null>(null);
  const [ready, setReady] = useState(false);
  const wait = useRef(0);
  useFrame(({ camera: { position } }, delta) => {
    wait.current -= delta;
    if (wanted || wait.current > 0) return;
    wait.current = 0.25;
    // Happens once, so it isn't a state update per frame.
    if (position.y > HIGH || pieces.some(({ at }) => Math.hypot(at[0] - position.x, at[2] - position.z) < LOAD_FROM)) setWanted(true);
  });
  useEffect(() => {
    if (!wanted) return;
    let here = true;
    loadShapes(pieces).then((found) => {
      if (here) setShapes(found);
    }, (error: unknown) => console.error('The building kit could not be loaded', error));
    return () => {
      here = false;
    };
  }, [wanted, pieces]);
  return (
    <>
      {!ready && <Boxes boxes={boxes} whole />}
      {!ready && <Kit parts={parts} />}
      {shapes && <Pieces pieces={pieces} shapes={shapes} visible={ready} onReady={setReady} />}
    </>
  );
}

function Pieces({ pieces, shapes, visible, onReady }: { pieces: Piece[]; shapes: Shapes; visible: boolean; onReady: (ready: boolean) => void }) {
  const { gl, camera: eye, scene } = useThree();
  const { shown, ids, shadow } = useMemo(() => {
    // Without this extension three.js would draw every piece in its own call, so then all are one mesh, always simple.
    const many = gl.extensions.has('WEBGL_multi_draw');
    const caster = many ? batch(pieces, shapes, ['simple']).mesh : merged(pieces, shapes, 'simple');
    caster.castShadow = true;
    // Only the near shadow picture sees this layer.
    caster.layers.set(FINE_LAYER);
    const { mesh, ids: found } = many ? batch(pieces, shapes, ['detailed', 'simple', 'far']) : { mesh: merged(pieces, shapes, 'simple'), ids: null };
    mesh.receiveShadow = true;
    return { shown: mesh, ids: found, shadow: caster };
  }, [gl, pieces, shapes]);
  // The boxes stay until the graphics card is ready to draw the pieces, so that nobody sees a gap.
  useEffect(() => {
    let here = true;
    const show = () => {
      if (here) onReady(true);
    };
    gl.compileAsync(shown, eye, scene).then(show, show);
    return () => {
      here = false;
      onReady(false);
    };
  }, [gl, eye, scene, shown, onReady]);

  const versions = useRef<Version[]>([]);
  const wait = useRef(0);
  useFrame(({ camera }, delta) => {
    if (!ids || !(shown instanceof BatchedMesh)) return;
    wait.current -= delta;
    if (wait.current > 0) return;
    wait.current = 0.2;
    const { x, y, z } = camera.position;
    for (const [i, { kind, at }] of pieces.entries()) {
      const before = versions.current[i] ?? 'simple';
      const away = Math.hypot(at[0] - x, at[1] - y, at[2] - z);
      const close = kind.startsWith('shutters') ? CLOSE_SHUTTERS : CLOSE;
      const now: Version = away < close + (before === 'detailed' ? EXTRA : 0) ? 'detailed'
        : ids.has(`${kind}/far`) && away > FAR + (before === 'far' ? 0 : EXTRA) ? 'far' : 'simple';
      if (now === before) continue;
      versions.current[i] = now;
      shown.setGeometryIdAt(i, ids.get(`${kind}/${now}`)!);
    }
  });
  return (
    <>
      <primitive object={shown} visible={visible} />
      <primitive object={shadow} visible={visible} />
    </>
  );
}
