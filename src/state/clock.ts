import { create } from 'zustand';

type ClockState = { hour: number; setHour: (hour: number) => void };

/** Time of day from 0 to 24. */
export const useClock = create<ClockState>((set) => ({ hour: 10, setHour: (hour) => set({ hour }) }));

export function formatHour(hour: number): string {
  const minutes = Math.round(hour * 60) % (24 * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
