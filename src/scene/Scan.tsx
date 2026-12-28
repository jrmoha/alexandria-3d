import { useThree } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import type { Scan as ScanData } from '../shared/scans.ts';
import { drop, loadSplats, type Splats } from './loadSplats.ts';

/** A scan of a real front, for looking only. See docs/decisions/007-scan-pilot.md. */
export function Scan({ scan }: { scan: ScanData }) {
  const renderer = useThree((s) => s.gl);
  const [splats, setSplats] = useState<Splats | null>(null);
  useEffect(() => {
    let gone = false;
    let loaded: Splats | null = null;
    void loadSplats(renderer, scan).then((found) => {
      if (!found) return;
      if (gone) return drop(found);
      loaded = found;
      setSplats(found);
    });
    return () => {
      gone = true;
      setSplats(null);
      if (loaded) drop(loaded);
    };
  }, [renderer, scan]);
  if (!splats) return null;
  return (
    <>
      <primitive object={splats.spark} />
      <primitive object={splats.mesh} />
    </>
  );
}
