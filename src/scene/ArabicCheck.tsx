import { Canvas } from '@react-three/fiber';
import { Suspense } from 'react';
import { NameText } from './NameText.tsx';

const SAMPLES = ['محطة الرمل', 'مقهى Delta 24', 'صيدلية (الرمل) 45-47', 'Trianon تريانون'];

/** Gate A check for T0.3. Open with ?check=arabic. */
export function ArabicCheck() {
  return (
    <Canvas camera={{ position: [0, 0, 10], fov: 50 }}>
      <color attach="background" args={['#f4ead5']} />
      <Suspense fallback={null}>
        {SAMPLES.map((name, i) => (
          <NameText key={name} name={name} position={[0, 2.6 - i * 2, 0]} />
        ))}
      </Suspense>
    </Canvas>
  );
}
