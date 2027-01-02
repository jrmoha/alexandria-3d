import { PointerLockControls } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Euler } from 'three';
import type { Facades } from '../shared/facades.ts';
import type { Area } from '../shared/schema.ts';
import { pose } from '../state/pose.ts';
import { parkedIn } from '../life/shared.ts';
import { arrange } from '../scene/arrange.ts';
import { stationOutlines } from '../scene/station.ts';
import { streetOutlines } from '../scene/streetPlaces.ts';
import { darwishOutline } from '../scene/cinemaPlace.ts';
import { eastOutlines } from '../scene/eastPlace.ts';
import { medicineOutlines } from '../scene/medicinePlace.ts';
import { fuelOutlines } from '../scene/fuelPlace.ts';
import { operaOutlines, openGate } from '../scene/operaPlace.ts';
import { STRAND, strandBuilding } from '../scene/strandPlace.ts';
import { AMIR, amirBuilding, amirOutlines } from '../scene/amirPlace.ts';
import { RIO, rioBuilding } from '../scene/rioPlace.ts';
import { statueOutline } from '../scene/statuePlace.ts';
import { HALL, terminalOutlines } from '../scene/terminal.ts';
import { worshipOutlines } from '../scene/worshipPlace.ts';
import { carOutline } from '../life/traffic.ts';
import { useMap } from '../state/map.ts';
import { createCollider } from './collision.ts';
import { createLanding, yawTo } from './landing.ts';
import { EYE_HEIGHT, MOVE_KEYS, velocity } from './motion.ts';

/** Clicking inside this element captures the mouse. The clock and map stay clickable. */
export const SCENE_ID = 'scene';
/** After a long pause, such as a hidden tab, move at most this much time. */
const MAX_FRAME_S = 0.5;

export function Player({ area, facades }: { area: Area; facades: Facades }) {
  const { collider, landing } = useMemo(() => {
    const buildings = openGate(area.buildings.filter((b) => b.id !== HALL)).map((b) => (b.id === RIO ? rioBuilding(b) : b.id === AMIR ? amirBuilding(b) : b.id === STRAND ? strandBuilding(b) : b));
    const solids = [
      ...parkedIn(area).map(carOutline), ...statueOutline(area), ...darwishOutline(area), ...amirOutlines(area), ...operaOutlines(area), ...fuelOutlines(area), ...eastOutlines(area), ...medicineOutlines(area), ...stationOutlines(area), ...worshipOutlines(area), ...terminalOutlines(area),
      ...streetOutlines(arrange(area, facades).objects),
    ];
    const walls = createCollider({ ...area, buildings }, solids);
    return { collider: walls, landing: createLanding(area, [...buildings.map((b) => b.outer), ...solids], walls) };
  }, [area, facades]);
  const keys = useRef(new Set<string>());
  const turn = useRef(new Euler(0, 0, 0, 'YXZ'));

  useEffect(() => {
    const held = keys.current;
    const down = (e: KeyboardEvent) => {
      // Arrow keys belong to the clock slider while it is focused.
      if (e.target instanceof HTMLInputElement && e.code.startsWith('Arrow')) return;
      if (useMap.getState().open) return;
      if (!MOVE_KEYS.has(e.code) || e.metaKey || e.ctrlKey || e.altKey) return;
      held.add(e.code);
      if (e.code.startsWith('Arrow')) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => {
      // macOS sends no keyup for keys released while Cmd is held.
      if (e.key === 'Meta') held.clear();
      else held.delete(e.code);
    };
    const release = () => held.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', release);
    };
  }, []);

  useFrame(({ camera }, delta) => {
    const { jump, open } = useMap.getState();
    if (open) keys.current.clear();
    if (jump) {
      const at = landing(jump.at);
      if (at) {
        camera.position.set(at[0], EYE_HEIGHT, at[1]);
        if (jump.look) camera.rotation.set(0, yawTo(at, jump.look), 0, 'YXZ');
      }
      useMap.setState({ jump: null });
    }
    const dt = Math.min(delta, MAX_FRAME_S);
    pose.yaw = turn.current.setFromQuaternion(camera.quaternion).y;
    const [vx, vz] = velocity(keys.current, pose.yaw);
    if (vx || vz) {
      const [x, z] = collider.move([camera.position.x, camera.position.z], [vx * dt, vz * dt]);
      camera.position.set(x, EYE_HEIGHT, z);
    }
    pose.x = camera.position.x;
    pose.z = camera.position.z;
  });

  return <PointerLockControls selector={`#${SCENE_ID}`} />;
}
