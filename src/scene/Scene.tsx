import type { Area } from '../shared/schema.ts';
import { Buildings } from './Buildings.tsx';
import { Details } from './Details.tsx';
import { Ground } from './Ground.tsx';
import { Labels } from './Labels.tsx';
import { Lamps } from './Lamps.tsx';
import { Lighting } from './Lighting.tsx';
import { Sea } from './Sea.tsx';
import { Streets } from './Streets.tsx';
import { Tram } from './Tram.tsx';
import { Trees } from './Trees.tsx';

export function Scene({ area }: { area: Area }) {
  return (
    <>
      <Lighting />
      <Ground area={area} />
      <Sea area={area} />
      <Streets streets={area.streets} />
      <Buildings buildings={area.buildings} />
      <Details area={area} />
      <Trees area={area} />
      <Lamps area={area} />
      <Labels area={area} />
      {area.tram && <Tram area={area} line={area.tram.line} />}
    </>
  );
}
