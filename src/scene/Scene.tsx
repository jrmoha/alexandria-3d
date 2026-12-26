import { useMemo } from 'react';
import type { Facades } from '../shared/facades.ts';
import { FEATURES } from '../shared/features.ts';
import type { Area } from '../shared/schema.ts';
import { Life } from '../life/Life.tsx';
import { Sound } from '../life/Sound.tsx';
import { Buildings } from './Buildings.tsx';
import { ContactShade } from './ContactShade.tsx';
import { dress } from './dress.ts';
import { Details } from './Details.tsx';
import { Ground } from './Ground.tsx';
import { Labels } from './Labels.tsx';
import { Lamps } from './Lamps.tsx';
import { Lighting } from './Lighting.tsx';
import { Sea } from './Sea.tsx';
import { shopSigns } from './labels.ts';
import { shopfronts } from './shops/plan.ts';
import { Shops } from './shops/Shops.tsx';
import { SkyDome } from './SkyDome.tsx';
import { Skyline } from './Skyline.tsx';
import { Streets } from './Streets.tsx';
import { Tram } from './Tram.tsx';
import { Trees } from './Trees.tsx';
import { Worship } from './Worship.tsx';
import { withoutVaults, worshipSigns } from './worshipPlace.ts';

export function Scene({ area, facades }: { area: Area; facades: Facades }) {
  const { dressed, signs, fronts } = useMemo(() => {
    const list = withoutVaults(dress(area.buildings, facades));
    const boards = [...shopSigns({ places: area.places, buildings: list.map((d) => d.building) }), ...worshipSigns(area)];
    return { dressed: list, signs: boards, fronts: shopfronts(list, boards, area.places) };
  }, [area, facades]);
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
      <ContactShade area={area} />
      <Trees area={area} />
      <Lamps area={area} />
      <Life area={area} />
      {FEATURES.sound && <Sound area={area} />}
      <Labels area={area} signs={signs} />
      {area.tram && <Tram area={area} line={area.tram.line} />}
    </>
  );
}
