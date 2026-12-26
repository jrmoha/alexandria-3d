import { Canvas } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import { AgXToneMapping } from 'three';
import { Player, SCENE_ID } from './player/Player.tsx';
import { EYE_HEIGHT } from './player/motion.ts';
import { ArabicCheck } from './scene/ArabicCheck.tsx';
import { PHOTO_VIEWS, PhotoCamera } from './scene/PhotoCamera.tsx';
import { Scene } from './scene/Scene.tsx';
import { TopCamera } from './scene/TopCamera.tsx';
import { FEATURES } from './shared/features.ts';
import { loadWorld, type World as WorldData } from './state/loadArea.ts';
import { Attribution } from './ui/Attribution.tsx';
import { Clock } from './ui/Clock.tsx';
import { LargeMap } from './ui/LargeMap.tsx';
import { Minimap } from './ui/Minimap.tsx';
import { SoundButton } from './ui/SoundButton.tsx';
import { StartScreen } from './ui/StartScreen.tsx';

const params = new URLSearchParams(globalThis.location?.search);

export function App() {
  return params.get('check') === 'arabic' ? <ArabicCheck /> : <World />;
}

function World() {
  const [world, setWorld] = useState<WorldData | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    loadWorld().then(setWorld, (e: unknown) => setError(String(e)));
  }, []);

  if (error) return <p role="alert" className="message">{error}</p>;
  if (!world) return <p className="message">Loading Alexandria…</p>;
  const { area, facades } = world;
  const { at, headingDeg } = area.spawn;
  const view = params.get('view') ?? '';
  const topView = view === 'top';
  const photo = PHOTO_VIEWS[view];
  return (
    <>
      <div id={SCENE_ID} className="scene">
        <Canvas
          shadows="percentage"
          // Softer than the default, with colors close to the photos.
          gl={{ toneMapping: AgXToneMapping, toneMappingExposure: 1.4 }}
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
          <Scene area={area} facades={facades} />
          {topView ? <TopCamera bounds={area.bounds} /> : photo ? <PhotoCamera view={photo} /> : <Player area={area} facades={facades} />}
        </Canvas>
        {!topView && !photo && <StartScreen />}
      </div>
      <Clock />
      {FEATURES.sound && <SoundButton />}
      {!topView && <Minimap area={area} />}
      {!topView && !photo && <LargeMap area={area} />}
      <Attribution />
    </>
  );
}
