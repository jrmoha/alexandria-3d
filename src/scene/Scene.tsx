import { useLayoutEffect, useMemo } from 'react';
import type { Facades } from '../shared/facades.ts';
import { FEATURES } from '../shared/features.ts';
import type { Scan as ScanData } from '../shared/scans.ts';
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
import { showRoofs } from './roofs.ts';
import { Scan } from './Scan.tsx';
import { Sea } from './Sea.tsx';
import { lightPools, litSigns } from './shops/lit.ts';
import { ShopGlow } from './shops/ShopGlow.tsx';
import { Shops } from './shops/Shops.tsx';
import { SkyDome } from './SkyDome.tsx';
import { Skyline } from './Skyline.tsx';
import { lampPosts } from './lampPosts.ts';
import { StreetObjects } from './StreetObjects.tsx';
import { Streets } from './Streets.tsx';
import { Tram } from './Tram.tsx';
import { Trees } from './Trees.tsx';
import { Cinema } from './Cinema.tsx';
import { Fuel } from './Fuel.tsx';
import { Near } from './Near.tsx';
import { Opera } from './Opera.tsx';
import { Rio } from './Rio.tsx';
import { East } from './East.tsx';
import { COLUMN, EAST } from './eastPlace.ts';
import { Feiter } from './Feiter.tsx';
import { Fort } from './Fort.tsx';
import { Terminal } from './Terminal.tsx';
import { Worship } from './Worship.tsx';
import { darwishAt, METRO } from './cinemaPlace.ts';
import { FEITER } from './feiterPlace.ts';
import { FUEL_PLOT } from './fuelPlace.ts';
import { GATE, HALL_FRONT } from './operaPlace.ts';
import { RIO } from './rioPlace.ts';
import { ringCentroid } from '../shared/geometry.ts';

export function Scene({ area, facades, scan }: { area: Area; facades: Facades; scan: ScanData | null }) {
  const { dressed, signs, fronts, objects } = useMemo(() => arrange(area, facades), [area, facades]);
  const pools = useMemo(() => lightPools(fronts.shops, objects.kiosks), [fronts, objects]);
  const lit = useMemo(() => litSigns(signs, fronts.shops), [signs, fronts]);
  const where = useMemo(() => {
    const middle = (id: string) => area.buildings.filter((b) => b.id === id).map((b) => ringCentroid(b.outer));
    const statue = darwishAt(area);
    return { feiter: middle(FEITER), cinema: [...middle(METRO), ...(statue ? [statue] : [])], opera: [...middle(HALL_FRONT), ...middle(GATE)], rio: middle(RIO), east: [COLUMN, ...EAST.flatMap(middle)], fuel: middle(FUEL_PLOT) };
  }, [area]);
  useLayoutEffect(() => showRoofs(area), [area]);
  return (
    <>
      <Lighting />
      <SkyDome />
      <Ground area={area} />
      <Sea area={area} />
      <Streets area={area} />
      <Skyline area={area} />
      <Buildings dressed={dressed} />
      <Shops shops={fronts.shops} />
      <ShopGlow pools={pools} />
      <Details area={area} dressed={dressed} signs={signs} fronts={fronts} />
      <Worship area={area} />
      <Terminal area={area} />
      <Near at={where.feiter}><Feiter area={area} /></Near>
      <Near at={where.cinema}><Cinema area={area} /></Near>
      <Near at={where.opera}><Opera area={area} /></Near>
      <Near at={where.fuel}><Fuel area={area} /></Near>
      <Near at={where.rio}><Rio area={area} /></Near>
      <Near at={where.east}><East area={area} /></Near>
      <Fort />
      <StreetObjects area={area} places={objects} lamps={lampPosts(area)} />
      <ContactShade area={area} />
      <Trees area={area} />
      <Lamps area={area} />
      <Life area={area} />
      {FEATURES.sound && <Sound area={area} />}
      <Labels area={area} signs={signs} lit={lit} />
      {area.tram && <Tram area={area} tram={area.tram} />}
      {scan && <Scan scan={scan} />}
    </>
  );
}
