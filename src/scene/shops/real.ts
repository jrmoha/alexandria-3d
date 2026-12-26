/** What the free 2024 street photos show of a shop. See docs/reference/buildings.md. */
export type RealShop = {
  /** How many openings it joins, when the wall has room. */
  bays: number;
  board: string;
  text: string;
  /** The color around the windows, when it is not the color of the board. */
  clad?: string;
  /** Two floors of display windows. */
  tall?: true;
  shutter?: 'middle' | 'sides';
};

export const REAL_SHOPS: ReadonlyMap<string, RealShop> = new Map(Object.entries({
  // دار المعارف: a white sign with red letters, white bricks, and a dark blue metal door on each side.
  'node/6464329688': { bays: 3, board: '#f1efe8', text: '#b3202a', clad: '#d9d8d2', shutter: 'sides' },
  // La Rose: all black, with pink letters.
  'node/9641958569': { bays: 2, board: '#17171a', text: '#e0407a', shutter: 'middle' },
  // Afrodit: black, with pale letters and a metal door in the middle.
  'node/11846671128': { bays: 2, board: '#1b1c1f', text: '#d8dadb', shutter: 'middle' },
  // Premark.s: black, with white letters.
  'node/11846671138': { bays: 2, board: '#141416', text: '#f4f4f0' },
  // صيدليات د. أسامة الطيبي: the corner pharmacy, white and red signs in an orange frame.
  'node/6464331286': { bays: 3, board: '#f2f0ea', text: '#c22a22', clad: '#d4542a' },
  // Rose: a red frame, two floors tall.
  'node/9654044403': { bays: 1, board: '#a01f2d', text: '#f7a8c4', tall: true },
  // Sara: a pale frame, two floors tall, with evening dresses.
  'node/9654044394': { bays: 2, board: '#ece6d8', text: '#7d5f1c', tall: true },
  // مسجد الصحابة and مسجد الرحمن: prayer rooms on the ground floor, with a small sign over the door.
  'node/10199455928': { bays: 1, board: '#1f3a2a', text: '#e8dc5a' },
  'node/11914887976': { bays: 1, board: '#dcdedd', text: '#1f9a5a' },
} satisfies Record<string, RealShop>));
