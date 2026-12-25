import { COLORS } from './colors.ts';

/** Fixed daylight. T3.2 replaces it with day and night. */
export function Lighting() {
  return (
    <>
      <color attach="background" args={[COLORS.sky]} />
      <hemisphereLight args={['#eaf6ff', '#b59d74', 1.6]} />
      <directionalLight position={[-120, 200, 90]} intensity={2.2} color="#fff1d6" />
    </>
  );
}
