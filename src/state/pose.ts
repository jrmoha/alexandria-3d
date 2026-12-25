/** Where the player is and which way they look. Written every frame, so it is not React state. */
export const pose = { x: 0, z: 0, yaw: 0 };

/** SVG transform for the map arrow. The map has x to the right and z down, so north is up. */
export const arrowTransform = ({ x, z, yaw }: typeof pose) =>
  `translate(${x.toFixed(1)} ${z.toFixed(1)}) rotate(${((-yaw * 180) / Math.PI).toFixed(1)})`;
