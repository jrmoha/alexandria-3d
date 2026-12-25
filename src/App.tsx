import { Canvas } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import { Player, SCENE_ID } from './player/Player.tsx';
import { EYE_HEIGHT } from './player/motion.ts';
import { ArabicCheck } from './scene/ArabicCheck.tsx';
import { Scene } from './scene/Scene.tsx';
import { TopCamera } from './scene/TopCamera.tsx';
import type { Area } from './shared/schema.ts';
import { loadArea } from './state/loadArea.ts';
import { Attribution } from './ui/Attribution.tsx';
import { Clock } from './ui/Clock.tsx';
import { Minimap } from './ui/Minimap.tsx';
import { SoundButton } from './ui/SoundButton.tsx';
import { StartScreen } from './ui/StartScreen.tsx';

const params = new URLSearchParams(globalThis.location?.search);

export function App() {
  return params.get('check') === 'arabic' ? <ArabicCheck /> : <World />;
}

function World() {
  const [area, setArea] = useState<Area | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    loadArea().then(setArea, (e: unknown) => setError(String(e)));
  }, []);

  if (error) return <p role="alert" className="message">{error}</p>;
  if (!area) return <p className="message">Loading Alexandria…</p>;
  const { at, headingDeg } = area.spawn;
  const topView = params.get('view') === 'top';
  return (
    <>
      <div id={SCENE_ID} className="scene">
        <Canvas
          shadows="percentage"
          onCreated={(state) => {
            if (import.meta.env.DEV) Object.assign(globalThis, { __scene: state });
          }}
          camera={{
            position: [at[0], EYE_HEIGHT, at[1]],
            rotation: [0, (-headingDeg * Math.PI) / 180, 0, 'YXZ'],
            fov: 70,
            near: 0.1,
            far: 2500,
          }}
        >
          <Scene area={area} />
          {topView ? <TopCamera bounds={area.bounds} /> : <Player area={area} />}
        </Canvas>
        {!topView && <StartScreen />}
      </div>
      <Clock />
      <SoundButton />
      {!topView && <Minimap area={area} />}
      <Attribution />
    </>
  );
}
