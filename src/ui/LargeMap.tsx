import { type MouseEvent, useEffect, useRef } from 'react';
import { SCENE_ID } from '../player/Player.tsx';
import type { Area } from '../shared/schema.ts';
import { type Jump, MAP_PLACES, useMap } from '../state/map.ts';
import { Arrow, MapDrawing, viewBox } from './MapDrawing.tsx';

/** M opens and closes the large map. */
export function LargeMap({ area }: { area: Area }) {
  const open = useMap((s) => s.open);
  useEffect(() => {
    const toggle = (e: KeyboardEvent) => {
      if (e.code !== 'KeyM' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const { open: shown, setOpen } = useMap.getState();
      setOpen(!shown);
    };
    window.addEventListener('keydown', toggle);
    return () => window.removeEventListener('keydown', toggle);
  }, []);
  return open && <MapDialog area={area} />;
}

function MapDialog({ area }: { area: Area }) {
  const setOpen = useMap((s) => s.setOpen);
  const jumpTo = useMap((s) => s.jumpTo);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    document.exitPointerLock();
    const shown = dialog.current;
    shown?.showModal();
    return () => shown?.close();
  }, []);

  const go = (jump: Jump) => {
    dialog.current?.close();
    jumpTo(jump);
    // The same as a click on the street: it captures the mouse again.
    document.getElementById(SCENE_ID)?.click();
  };
  const pick = (e: MouseEvent<SVGSVGElement>) => {
    const matrix = e.currentTarget.getScreenCTM();
    if (!matrix) return;
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    go({ at: [x, y] });
  };

  return (
    <dialog ref={dialog} className="map" aria-labelledby="map-title" onCancel={() => setOpen(false)}>
      <header>
        <h2 id="map-title">Where do you want to go?</h2>
        <p>Pick a place, or click the map. A click on a building takes you to the nearest street.</p>
        <button type="button" onClick={() => setOpen(false)}>Close</button>
      </header>
      <div>
        {/* The list beside it does the same with the keyboard. */}
        {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
        <svg viewBox={viewBox(area)} onClick={pick} aria-hidden="true">
          <MapDrawing area={area} />
          {MAP_PLACES.map(({ en, look: [x, z] }, i) => (
            <g key={en} transform={`translate(${x} ${z})`}>
              <circle r={15} />
              <text y={6.5}>{i + 1}</text>
            </g>
          ))}
          <Arrow scale={0.8} />
        </svg>
        <ol>
          {MAP_PLACES.map((place, i) => (
            <li key={place.en}>
              <button type="button" onClick={() => go(place)}>
                <b>{i + 1}</b>
                <span><span lang="ar" dir="rtl">{place.ar}</span><small>{place.en}</small></span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </dialog>
  );
}
