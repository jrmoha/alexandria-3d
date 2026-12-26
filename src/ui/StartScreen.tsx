import { useEffect, useState } from 'react';
import { FEATURES } from '../shared/features.ts';

const CONTROLS = [
  ['Mouse', 'Look around'],
  ['W A S D or arrows', 'Walk'],
  ['Shift', 'Run'],
  ...(FEATURES.sound ? [['M', 'Sound on or off']] : []),
  ['Esc', 'Free the mouse, to change the time of day'],
];

/**
 * Title and controls, then a short reminder whenever the mouse is free.
 * It sits inside the scene element, so its click also captures the mouse.
 */
export function StartScreen() {
  const [started, setStarted] = useState(false);
  const [captured, setCaptured] = useState(false);
  useEffect(() => {
    const change = () => setCaptured(document.pointerLockElement !== null);
    document.addEventListener('pointerlockchange', change);
    return () => document.removeEventListener('pointerlockchange', change);
  }, []);

  if (started) return captured ? null : <p className="hint">Click the street to look around</p>;
  return (
    <div className="start">
      <main>
        <h1>
          <span lang="ar" dir="rtl">محطة الرمل</span>
          Alexandria 3D
        </h1>
        <p>Take a walk around Raml Station, from the tram stop to the Corniche.</p>
        <dl>
          {CONTROLS.map(([key, action]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{action}</dd>
            </div>
          ))}
        </dl>
        <button type="button" onClick={(e) => { e.currentTarget.blur(); setStarted(true); }}>Start walking</button>
        <p className="note">
          Streets and nearly all names come from OpenStreetMap. Many buildings, and all the small details, are imagined. Needs a keyboard and a mouse.
        </p>
      </main>
    </div>
  );
}
