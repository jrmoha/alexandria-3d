import { Canvas } from '@react-three/fiber';

export function App() {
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
