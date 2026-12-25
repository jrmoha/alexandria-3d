import type { Area } from '../shared/schema.ts';
import { Buildings } from './Buildings.tsx';
import { Ground } from './Ground.tsx';
import { Lighting } from './Lighting.tsx';
import { Sea } from './Sea.tsx';
import { Streets } from './Streets.tsx';

export function Scene({ area }: { area: Area }) {
  return (
    <>
      <Lighting />
      <Ground area={area} />
      <Sea area={area} />
      <Streets streets={area.streets} />
      <Buildings buildings={area.buildings} />
    </>
  );
}
