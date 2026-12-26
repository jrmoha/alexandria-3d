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
  // X.Ford: a taupe front with white letters.
  'node/11907527038': { bays: 3, board: '#6e675c', text: '#f6f4ee', clad: '#5a544b' },
  // Orphanides Pharmacy: a white sign with black letters on dark grey stone.
  'node/9641958540': { bays: 3, board: '#eeece4', text: '#1c1c1e', clad: '#4b4d50', shutter: 'middle' },
  // Diamont: purple, with orange letters.
  'node/9641958570': { bays: 2, board: '#54306f', text: '#f0a13a' },
  // Cavello: a black corner sign with a red edge.
  'node/9750965593': { bays: 3, board: '#1c1c1f', text: '#c9ccd0', clad: '#7d1f26' },
  // Cobra: a white sign with gold letters.
  'node/11914887977': { bays: 1, board: '#efeee9', text: '#c99a2a', clad: '#23211f' },
  // العزبى: blue, with white letters.
  'node/11914887985': { bays: 2, board: '#1f3f9a', text: '#ffffff' },
  // Baggi: black, with white letters.
  'node/11914887990': { bays: 1, board: '#141416', text: '#f4f4f0' },
  // خليل, at the Moassat Building: a white and blue sign over grey doors.
  'node/9345182231': { bays: 2, board: '#f1f0ec', text: '#23408f', clad: '#2a2b2e' },
  // Bonbon: black, with red letters and a metal door.
  'node/9345182247': { bays: 2, board: '#1a1b1f', text: '#d3222e', shutter: 'middle' },
  // These four are not in OSM. Dody: black, with copper letters.
  'photo/dody': { bays: 2, board: '#15151b', text: '#d8a08e' },
  // قطونيل: a grey-brown sign with white letters, in dark blue.
  'photo/cottonil': { bays: 1, board: '#8b8478', text: '#f6f6f2', clad: '#1c2446' },
  // فواز: a white sign with blue letters over grey metal doors.
  'photo/fawaz': { bays: 2, board: '#e9e7e0', text: '#23429a', clad: '#c9c5ba', shutter: 'middle' },
  // محمود عقيلة مصطفى: a pale sign with red letters, in a red frame.
  'photo/okaila': { bays: 2, board: '#d2d0ca', text: '#b01f2a', clad: '#a81f28', shutter: 'middle' },
  // Omar Effendi: big blue letters on a pale wall, on the tram side and on the other side.
  'sign/omar-effendi': { bays: 4, board: '#cdc3b4', text: '#0b5a94', clad: '#cdc3b4' },
  'node/9699107062': { bays: 2, board: '#cdc3b4', text: '#0b5a94' },
  // The gold letters over the door of the Cecil.
  'sign/cecil': { bays: 1, board: '#14110f', text: '#d9b45c' },
  // مسجد الصحابة and مسجد الرحمن: prayer rooms on the ground floor, with a small sign over the door.
  'node/10199455928': { bays: 1, board: '#1f3a2a', text: '#e8dc5a' },
  'node/11914887976': { bays: 1, board: '#dcdedd', text: '#1f9a5a' },
} satisfies Record<string, RealShop>));
