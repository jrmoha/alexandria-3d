import { create } from 'zustand';
import type { Pt } from '../shared/geometry.ts';

/** A place to stand, and a point to look at. Without one, the player keeps looking the same way. */
export type Jump = { at: Pt; look?: Pt };
type MapState = { started: boolean; open: boolean; jump: Jump | null; start: () => void; setOpen: (open: boolean) => void; jumpTo: (jump: Jump) => void };

/** The large map, and where it sends the player. The player takes the jump and clears it. */
export const useMap = create<MapState>((set) => ({
  started: false,
  open: false,
  jump: null,
  start: () => set({ started: true }),
  setOpen: (open) => set((s) => ({ open: open && s.started })),
  jumpTo: (jump) => set({ jump, open: false }),
}));

export type MapPlace = Required<Jump> & { ar: string; en: string };
/** Known places, each seen from a good spot. */
export const MAP_PLACES: readonly MapPlace[] = [
  { ar: 'محطة الرمل', en: 'Raml Station', at: [104, -103], look: [140, -134] },
  { ar: 'تمثال سعد زغلول', en: 'Saad Zaghloul statue', at: [-46, -90], look: [-37.6, -68.3] },
  { ar: 'فندق سيسيل', en: 'Cecil Hotel', at: [-66, -72], look: [-122, -48] },
  { ar: 'الكاتدرائية المرقسية', en: 'Cathedral of St. Mark', at: [-65, 242], look: [-44.3, 228.8] },
  { ar: 'سينما مترو', en: 'Metro Cinema', at: [404, 300], look: [398, 279] },
  { ar: 'أوبرا الإسكندرية', en: 'Opera House', at: [206, 406], look: [196, 388] },
  { ar: 'سينما ريو', en: 'Cinema Rio', at: [334, 385], look: [337.6, 399] },
  { ar: 'طريق الحرية', en: 'Al Horeya Road', at: [608, 274], look: [625, 250] },
  { ar: 'المتحف اليونانى الرومانى', en: 'Graeco-Roman Museum', at: [633, 135], look: [650, 127] },
  { ar: 'ميدان الخرطوم', en: 'Khartoum Square', at: [753, -104], look: [753, -121.2] },
];
