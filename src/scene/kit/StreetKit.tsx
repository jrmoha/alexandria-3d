import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BatchedMesh } from 'three';
import { FINE_LAYER } from '../sunShadows.ts';
import { batch, loadShapes, merged, type Shapes, type Version } from './pieces.ts';
import type { Piece } from './street.ts';

/** Closer than this a piece is drawn in full. It gets simple again a little farther away, so it doesn't flip back and forth. */
const CLOSE = 20;
/** Farther than this, the gaps between slats are thinner than a pixel and would turn into waves. */
const CLOSE_SHUTTERS = 13;
const EXTRA = 2;

/** The dressed fronts of Saad Zaghloul Street: one draw call, and one for their shadows. */
export function StreetKit({ pieces }: { pieces: Piece[] }) {
  const [shapes, setShapes] = useState<Shapes | null>(null);
  useEffect(() => {
    let wanted = true;
    loadShapes(pieces).then((found) => {
      if (wanted) setShapes(found);
    }, (error: unknown) => console.error('The building kit could not be loaded', error));
    return () => {
      wanted = false;
    };
  }, [pieces]);
  return shapes && <Pieces pieces={pieces} shapes={shapes} />;
}

function Pieces({ pieces, shapes }: { pieces: Piece[]; shapes: Shapes }) {
  const gl = useThree((s) => s.gl);
  const { shown, ids, shadow } = useMemo(() => {
    // Without this extension three.js would draw every piece in its own call, so then all are one mesh, always simple.
    const many = gl.extensions.has('WEBGL_multi_draw');
    const caster = many ? batch(pieces, shapes, ['simple']).mesh : merged(pieces, shapes, 'simple');
    caster.castShadow = true;
    // Only the near shadow picture sees this layer.
    caster.layers.set(FINE_LAYER);
    const { mesh, ids: found } = many ? batch(pieces, shapes, ['detailed', 'simple']) : { mesh: merged(pieces, shapes, 'simple'), ids: null };
    mesh.receiveShadow = true;
    return { shown: mesh, ids: found, shadow: caster };
  }, [gl, pieces, shapes]);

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
      const now: Version = away < close + (before === 'detailed' ? EXTRA : 0) ? 'detailed' : 'simple';
      if (now === before) continue;
      versions.current[i] = now;
      shown.setGeometryIdAt(i, ids.get(`${kind}/${now}`)!);
    }
  });
  return (
    <>
      <primitive object={shown} />
      <primitive object={shadow} />
    </>
  );
}
