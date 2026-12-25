import { Canvas } from '@react-three/fiber';
import { ArabicCheck } from './scene/ArabicCheck.tsx';

const check = new URLSearchParams(globalThis.location?.search).get('check');

export function App() {
  if (check === 'arabic') return <ArabicCheck />;
  return (
    <Canvas camera={{ position: [4, 3, 6], fov: 60 }}>
      <color attach="background" args={['#bfe3f2']} />
      <ambientLight intensity={1} />
      <directionalLight position={[5, 8, 3]} intensity={2} />
      <mesh>
        <boxGeometry args={[2, 2, 2]} />
        <meshStandardMaterial color="#e0c79a" />
      </mesh>
    </Canvas>
  );
}
