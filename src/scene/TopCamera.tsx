import { OrthographicCamera } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import type { Area } from '../shared/schema.ts';

/** Map view for checking the scene against OSM. Open with ?view=top. North is up. */
export function TopCamera({ bounds }: { bounds: Area['bounds'] }) {
  const size = useThree((s) => s.size);
  const zoom = Math.min(size.width / (bounds.maxX - bounds.minX), size.height / (bounds.maxZ - bounds.minZ));
  return (
    <OrthographicCamera
      makeDefault
      zoom={zoom}
      near={1}
      far={500}
      position={[(bounds.minX + bounds.maxX) / 2, 190, (bounds.minZ + bounds.maxZ) / 2]}
      rotation={[-Math.PI / 2, 0, 0]}
    />
  );
}
