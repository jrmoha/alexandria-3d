import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import { type DirectionalLight, Object3D } from 'three';
import { Boxes } from '../Boxes.tsx';
import { HIGH } from '../Near.tsx';
import { FINE_LAYER } from '../sunShadows.ts';
import { type Drawn, EXTRA, FAR, inParts } from './inParts.ts';
import { batch, loadShapes, type Shapes, type Version } from './pieces.ts';
import { Kit } from './Kit.tsx';
import { oldParts, standIn } from './standIn.ts';
import type { Piece } from './street.ts';

/** Closer than this a piece is drawn in full. It gets simple again a little farther away, so it doesn't flip back and forth. */
const CLOSE = 20;
/** Farther than this, the gaps between slats are thinner than a pixel and would turn into waves. */
const CLOSE_SHUTTERS = 13;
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

/** All pieces in one draw call. Each has its own version, by how far away it is. */
function atOnce(pieces: readonly Piece[], shapes: Shapes): Drawn {
  const { mesh: shown, ids } = batch(pieces, shapes, ['detailed', 'simple', 'far']);
  const { mesh: shadow } = batch(pieces, shapes, ['simple']);
  const versions: Version[] = [];
  return {
    shown, shadow,
    choose(x, y, z) {
      for (const [i, { kind, at }] of pieces.entries()) {
        const before = versions[i] ?? 'simple';
        const away = Math.hypot(at[0] - x, at[1] - y, at[2] - z);
        const close = kind.startsWith('shutters') ? CLOSE_SHUTTERS : CLOSE;
        const now: Version = away < close + (before === 'detailed' ? EXTRA : 0) ? 'detailed'
          : ids.has(`${kind}/far`) && away > FAR + (before === 'far' ? 0 : EXTRA) ? 'far' : 'simple';
        if (now === before) continue;
        versions[i] = now;
        shown.setGeometryIdAt(i, ids.get(`${kind}/${now}`)!);
      }
    },
  };
}

function Pieces({ pieces, shapes, visible, onReady }: { pieces: Piece[]; shapes: Shapes; visible: boolean; onReady: (ready: boolean) => void }) {
  const { gl, camera: eye, scene } = useThree();
  const { shown, shadow, choose } = useMemo(() => {
    // Without this extension three.js would draw every piece in its own call.
    const drawn = (gl.extensions.has('WEBGL_multi_draw') ? atOnce : inParts)(pieces, shapes);
    drawn.shown.traverse((part) => {
      part.receiveShadow = true;
    });
    drawn.shadow.traverse((part) => {
      part.castShadow = true;
      // Only the near shadow picture sees this layer.
      part.layers.set(FINE_LAYER);
    });
    const { aim, shown: seen } = drawn;
    if (aim) {
      // The light that carries the near shadow picture.
      let light: DirectionalLight | undefined;
      // three.js calls this when it starts to draw, after everything that moves the camera and the light.
      seen.updateMatrixWorld = (force) => {
        light ??= scene.getObjectsByProperty('isDirectionalLight', true).map((found) => found as DirectionalLight).find((found) => found.shadow.camera.layers.isEnabled(FINE_LAYER));
        if (light) aim(eye, light);
        Object3D.prototype.updateMatrixWorld.call(seen, force);
      };
    }
    return drawn;
  }, [gl, eye, scene, pieces, shapes]);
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

  const wait = useRef(0);
  useFrame(({ camera: { position } }, delta) => {
    wait.current -= delta;
    if (wait.current > 0) return;
    wait.current = 0.2;
    choose(position.x, position.y, position.z);
  });
  return (
    <>
      <primitive object={shown} visible={visible} />
      <primitive object={shadow} visible={visible} />
    </>
  );
}
