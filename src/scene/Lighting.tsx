import { COLORS } from './colors.ts';

/** Fixed daylight, with haze that hides the edge of the world. T3.2 replaces it with day and night. */
export function Lighting() {
  return (
    <>
      <color attach="background" args={[COLORS.sky]} />
      <fog attach="fog" args={[COLORS.sky, 200, 1000]} />
      <hemisphereLight args={['#eaf6ff', '#b59d74', 1.6]} />
      <directionalLight position={[-120, 200, 90]} intensity={2.2} color="#fff1d6" />
    </>
  );
}
