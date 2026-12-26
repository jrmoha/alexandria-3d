import { useMemo } from 'react';
import type { Facades } from '../shared/facades.ts';
import { FEATURES } from '../shared/features.ts';
import type { Area } from '../shared/schema.ts';
import { Life } from '../life/Life.tsx';
import { Sound } from '../life/Sound.tsx';
import { arrange } from './arrange.ts';
import { Buildings } from './Buildings.tsx';
import { ContactShade } from './ContactShade.tsx';
import { Details } from './Details.tsx';
import { Ground } from './Ground.tsx';
import { Labels } from './Labels.tsx';
import { Lamps } from './Lamps.tsx';
import { Lighting } from './Lighting.tsx';
import { Sea } from './Sea.tsx';
import { Shops } from './shops/Shops.tsx';
import { SkyDome } from './SkyDome.tsx';
import { Skyline } from './Skyline.tsx';
import { StreetObjects } from './StreetObjects.tsx';
import { Streets } from './Streets.tsx';
import { Tram } from './Tram.tsx';
import { Trees } from './Trees.tsx';
import { Cinema } from './Cinema.tsx';
import { Fuel } from './Fuel.tsx';
import { Opera } from './Opera.tsx';
import { Rio } from './Rio.tsx';
import { Feiter } from './Feiter.tsx';
import { Fort } from './Fort.tsx';
import { Terminal } from './Terminal.tsx';
import { Worship } from './Worship.tsx';

export function Scene({ area, facades }: { area: Area; facades: Facades }) {
  const { dressed, signs, fronts, objects } = useMemo(() => arrange(area, facades), [area, facades]);
  return (
    <>
      <Lighting />
      <SkyDome />
      <Ground area={area} />
      <Sea area={area} />
      <Streets streets={area.streets} />
      <Skyline area={area} />
      <Buildings dressed={dressed} />
      <Shops shops={fronts.shops} />
      <Details area={area} dressed={dressed} signs={signs} fronts={fronts} />
      <Worship area={area} />
      <Terminal area={area} />
      <Feiter area={area} />
      <Cinema area={area} />
      <Opera area={area} />
      <Fuel area={area} />
      <Rio area={area} />
      <Fort />
      <StreetObjects places={objects} />
      <ContactShade area={area} />
      <Trees area={area} />
      <Lamps area={area} />
      <Life area={area} />
      {FEATURES.sound && <Sound area={area} />}
      <Labels area={area} signs={signs} />
      {area.tram && <Tram area={area} tram={area.tram} />}
    </>
  );
}
