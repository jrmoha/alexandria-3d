import { create } from 'zustand';

type SoundState = { on: boolean; toggle: () => void };

export const useSound = create<SoundState>((set) => ({ on: true, toggle: () => set((s) => ({ on: !s.on })) }));
