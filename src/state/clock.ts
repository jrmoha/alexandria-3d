import { create } from 'zustand';
import { address } from './address.ts';

type ClockState = { hour: number; setHour: (hour: number) => void };

/** Time of day from 0 to 24. Starts at 10:00, or at ?hour= in the address. */
export const useClock = create<ClockState>((set) => ({ hour: address.hour ?? 10, setHour: (hour) => set({ hour }) }));

export function formatHour(hour: number): string {
  const minutes = Math.round(hour * 60) % (24 * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
