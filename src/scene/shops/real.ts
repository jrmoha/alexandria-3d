import type { Room } from './kinds.ts';

/** What photos of the street show of a shop. See docs/reference/buildings.md. */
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
  /** The way it faces in the photo, as [east, south], when the nearest wall is the wrong one. */
  faces?: [number, number];
  /** Cloth over the windows: its color, and the second color when it is striped. */
  awning?: [string, string?];
  /** A small tile roof above the sign. */
  tiles?: true;
  /** A row of sash windows with small panes, in this color, see paned.ts. */
  panes?: string;
  /** The name on three plates between slats, over a door and two windows with cloth in this color, see slatted.ts. */
  cloth?: string;
  /** The place whose lights it shares at night, when this is another side of the same shop. */
  lights?: string;
  /** The name stands on a board that is drawn elsewhere, so it gets none of its own. */
  painted?: true;
  /** With `cloth`: a long front without a door, with four plates. */
  long?: true;
  /** What you see inside, when the kind of place in OSM doesn't fit. */
  inside?: Room | 'closed';
  /** The name as the sign has it, when that is more than the map's name. */
  sign?: string;
  /** The height of its letters in meters, when they fill the board more than usual. */
  letters?: number;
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
  // El Ahram bookshop: dark letters on cream stone.
  'way/1050090374': { bays: 2, board: '#ddd0b4', text: '#3a2a20', clad: '#cfc3a8' },
  // QNB: a white sign with dark blue letters around the narrow end of its building.
  'node/3051911930': { bays: 2, board: '#f3f2ee', text: '#1f2a5a', clad: '#e9e4d2', faces: [-1, 0.35] },
  // فوكاتشاريا: carved cream stone around a round corner.
  'node/9656178654': { bays: 1, board: '#e3cf9c', text: '#4a3218', clad: '#dcc48c' },
  // The banks and the café in the Paraskevas Building: ADIB white on dark blue, ADCB dark on white, The Chocolate Factory all black.
  'node/12289763999': { bays: 3, board: '#22407c', text: '#f4f4f0', clad: '#e6e8ea', faces: [-0.4, -1] },
  'node/9349213260': { bays: 3, board: '#f2f1ec', text: '#2a2a2c', clad: '#e4e2dc', faces: [-0.4, -1] },
  'node/9407937913': { bays: 3, board: '#17181a', text: '#e8dcc0', faces: [-0.4, -1] },
  // Suez Canal Bank: white letters on blue, over pale tiles.
  'node/9349221318': { bays: 3, board: '#2f6ea6', text: '#ffffff', clad: '#dfe3e2', faces: [0.4, 1], tall: true },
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
  // The shops with photo/ ids are not in OSM, see docs/decisions/004-shops-from-photos.md. Dody: black, with copper letters.
  'photo/dody': { bays: 2, board: '#15151b', text: '#d8a08e' },
  // قطونيل: a grey-brown sign with white letters, in dark blue.
  'photo/cottonil': { bays: 1, board: '#8b8478', text: '#f6f6f2', clad: '#1c2446' },
  // فواز: a white sign with blue letters over grey metal doors.
  'photo/fawaz': { bays: 2, board: '#e9e7e0', text: '#23429a', clad: '#c9c5ba', shutter: 'middle' },
  // محمود عقيلة مصطفى: a pale sign with red letters, in a red frame.
  'photo/okaila': { bays: 2, board: '#d2d0ca', text: '#b01f2a', clad: '#a81f28', shutter: 'middle' },
  // عويضة: white letters on dark grey, with a blue-green awning.
  'photo/awida': { bays: 1, board: '#3a4043', text: '#f2f2ee', faces: [-1, -1], awning: ['#2f5f6c'] },
  // الحلبي: red letters on white, in a red-brown front.
  'photo/halabi': { bays: 1, board: '#f1eeea', text: '#c01f28', clad: '#8e4030', faces: [-1, -1], awning: ['#cbb89c'] },
  // نظارات لندن: pale letters on black, in a white front.
  'photo/london': { bays: 1, board: '#1c1c1e', text: '#eef0ee', clad: '#f0efea', faces: [-1, -1], awning: ['#a3a39d'] },
  // العمدة: white letters on bright red, with a red awning.
  'photo/omda': { bays: 2, board: '#d01f28', text: '#ffffff', faces: [-1, -1], awning: ['#b5202a'], shutter: 'middle' },
  // كشرى الهرم: red letters on black, over white metal doors.
  'photo/haram': { bays: 2, board: '#17171a', text: '#d8392f', faces: [-1, 1], shutter: 'middle' },
  // The food row by the station. KFC: white letters on grey metal, two floors tall, with the red bands of landmarks.ts. Street photo 3.
  'node/6591779089': { bays: 4, board: '#55585c', text: '#f4f4f2', clad: '#55585c', tall: true, faces: [-1, -1], sign: 'KFC دجاج كنتاكي', letters: 0.6 },
  // Baskin Robbins: white letters on dark purple, beside KFC.
  'ovt/50e6504d-05a9-4d1a-8d15-67278ac18f04': { bays: 1, board: '#3b2f68', text: '#f4f2f4', faces: [-1, -1] },
  // محمصة مفيد: pale letters on brown stone, with a red awning. بـ لبن: white letters on blue. That its blue awning is open is a guess. Both are after KFC.
  'ovt/b8d2c5a2-f742-4c5e-8f7a-591446be465a': { bays: 1, board: '#7a6244', text: '#f0e8d6', clad: '#927753', faces: [-1, -1], awning: ['#98222e'], letters: 0.85 },
  'ovt/50a76657-4ae5-405e-81bf-e196497db388': { bays: 1, board: '#3c4590', text: '#f2f2f6', clad: '#4d5aa6', faces: [-1, -1], awning: ['#4d5aa6'], sign: 'بـ لبن', letters: 0.6 },
  // العزبى at the junction: white letters on blue. Its big board and the names above it are in strand.ts.
  'sign/ezaby': { bays: 2, board: '#1f3f9a', text: '#ffffff' },
  'sign/ezaby-board': { bays: 1, board: '#1f3f9a', text: '#ffffff', painted: true },
  'sign/strand': { bays: 1, board: '#d6d7da', text: '#756b57', painted: true },
  'sign/santos': { bays: 1, board: '#d6d7da', text: '#b02a5c', painted: true },
  // جاد: red letters on grey metal, over a red awning. It faces the station, beside Buffet Misr.
  'node/9379262474': { bays: 2, board: '#a3a8ad', text: '#a00d18', clad: '#4a4f56', faces: [-1, -1], awning: ['#c8232d'] },
  // بوفيه مصر: white letters on dark brown stone, and a striped awning.
  'node/9663860006': { bays: 3, board: '#2e2723', text: '#f2f0ea', clad: '#3b322b', faces: [-1, -1], awning: ['#b04440', '#e6ddd0'] },
  // الصعيدى: gold letters on dark brown, in red granite, with a turquoise awning.
  'node/9663859999': { bays: 2, board: '#3a2620', text: '#d8b25a', clad: '#6e2f28', faces: [-1, -1], awning: ['#3fb3c2'] },
  // تاڤرنا: white letters on red bricks, under a small tile roof.
  'node/9663860002': { bays: 2, board: '#86452f', text: '#f4f2ee', clad: '#86452f', faces: [-1, -1], tiles: true },
  // Al-Abyad: green letters on black, on its own stand by the station.
  'node/9407937892': { bays: 1, board: '#101512', text: '#7ccf5a' },
  // Old street: red letters on dark brown wood, under a strip of tiles, in a pale front.
  'node/8843900719': { bays: 4, board: '#2e1a12', text: '#ff5a45', clad: '#d9d3c2', tiles: true },
  // Rivoli and Anatomic stand side by side on شارع صلاح مصطفى.
  'node/9750965587': { bays: 2, board: '#ece4a8', text: '#1f4a2c', clad: '#d8d4c6', faces: [0.4, 0.92], awning: ['#2f7a4a', '#eef0e6'] },
  'node/9750965582': { bays: 2, board: '#1a1a1c', text: '#f2f2f0', faces: [0.4, 0.92], shutter: 'middle' },
  // Beside Old street: أثار للسياحة in the same wood, and العربية للطيران, white on red.
  'photo/athar': { bays: 1, board: '#3a2116', text: '#ff7a4a', clad: '#d9d3c2', faces: [-0.1, -1] },
  'photo/air-arabia': { bays: 2, board: '#b01f2e', text: '#f6f4f0', clad: '#c9592c', faces: [-0.1, -1] },
  // Across the side street, on the ground floor of a building with two round bays.
  'photo/nasco': { bays: 3, board: '#2c323c', text: '#ead84a', faces: [-0.4, -1] },
  'photo/ibi': { bays: 1, board: '#eeeae0', text: '#7a1d22', clad: '#a89c86', faces: [-0.4, -1] },
  'photo/rocca': { bays: 2, board: '#1b1f3a', text: '#f0f0f2', clad: '#8f959c', faces: [-0.4, -1] },
  // Hankook tires: white letters on black, over brown metal doors. K Travel is two floors above.
  'photo/hankook': { bays: 2, board: '#1d1d1b', text: '#f4f2ea', clad: '#8a7560', faces: [-0.1, -1], shutter: 'sides' },
  'sign/k-travel': { bays: 2, board: '#4a4c4d', text: '#f6f5f0' },
  // محمد أحمد: gold letters on grey stone, under the station's roof.
  'photo/foul-ahmed': { bays: 1, board: '#5a5452', text: '#e6b84a' },
  // Egyptian Tourist Authority: white letters on turquoise.
  'node/9388509238': { bays: 2, board: '#3aa3c0', text: '#ffffff', clad: '#b9a48a' },
  // The Triomphe Hotel: a white board with blue letters on the top floor.
  'sign/triomphe': { bays: 1, board: '#f0eee8', text: '#1d3f78' },
  // Libyan Airlines: dark letters on a cream board, under the hotel.
  'node/6641324287': { bays: 3, board: '#eadfc8', text: '#3b2a22', faces: [0.35, 1] },
  // West end of the same street. ابو ناصر: yellow on black. عزة: white on blue, with red. حميدو: green on cream.
  'node/6591221587': { bays: 1, board: '#1c1a16', text: '#f0c82e', faces: [-0.1, -1], tiles: true },
  'photo/athar-2': { bays: 1, board: '#8c9094', text: '#d8401c', clad: '#f0702a', faces: [-0.1, -1] },
  'photo/hamido': { bays: 2, board: '#e3d3b0', text: '#2a6a44', clad: '#d6c4a0', faces: [-0.1, -1] },
  'node/9345182250': { bays: 2, board: '#22285e', text: '#f4f2ee', clad: '#c02a30', faces: [-0.1, -1] },
  // Défilé: pale gold letters on blue, on a white corner.
  'photo/defile': { bays: 2, board: '#1f3350', text: '#e3d3a4', clad: '#dedbd2', faces: [-1, 0] },
  // Mohamed Feiter: old rose letters on white stone.
  'sign/feiter-row': { bays: 4, board: '#e4dccb', text: '#8c4a48', clad: '#ddd4c2' },
  'sign/feiter': { bays: 3, board: '#e4dccb', text: '#8c4a48', clad: '#ddd4c2' },
  // Omar Effendi: big blue letters on a pale wall, on the tram side and on the other side.
  'sign/omar-effendi': { bays: 4, board: '#cdc3b4', text: '#0b5a94', clad: '#cdc3b4' },
  'node/9699107062': { bays: 2, board: '#cdc3b4', text: '#0b5a94' },
  // Big gold letters on the beige band of Alexa Tower.
  'sign/alexa-tower': { bays: 3, board: '#c9b592', text: '#5e3f0a' },
  // Kamar: black, with white letters, beside the tower.
  'node/9654044404': { bays: 2, board: '#17181a', text: '#f0f0ee', shutter: 'middle' },
  // The gold letters over the door of the Cecil.
  'sign/cecil': { bays: 1, board: '#14110f', text: '#d9b45c' },
  // مسجد الصحابة and مسجد الرحمن: prayer rooms on the ground floor, with a small sign over the door.
  'node/10199455928': { bays: 1, board: '#1f3a2a', text: '#e8dc5a' },
  'node/11914887976': { bays: 1, board: '#dcdedd', text: '#1f9a5a' },
  // جاد: black corner signs with red letters.
  'node/6254476293': { bays: 2, board: '#1b1d1c', text: '#f0372e', clad: '#232826', awning: ['#c96a4a'] },
  // Brazilian Coffee Stores: turquoise tiles with dark letters, and green and white cloth.
  'photo/brazilian': { bays: 3, board: '#2f9a86', text: '#2a1f1c', clad: '#5a3a28', awning: ['#2f8f6c', '#efeee6'] },
  // إيليت: a blue wooden front with white sash windows, and red letters. Street photo 7.
  'node/9652132261': { bays: 3, board: '#24519a', text: '#b3282c', clad: '#2a58a0', panes: '#e9ecef', inside: 'cafe', sign: 'Elite إيليت', letters: 0.64 },
  // تريانون: a cream front with slats, its name three times in dark letters, and dark red cloth. Street photo 5
  // shows the side on Saad Zaghloul Street. The other side has the same band, see landmarks.ts.
  'node/6591808485': { bays: 3, board: '#f3e8c9', text: '#34211f', clad: '#f0dfb0', cloth: '#522129', sign: 'Trianon', letters: 0.52, faces: [0.73, 0.68] },
  // Only the colors of the two names on Amir Cinema's board, see amirPlace.ts.
  'sign/amir': { bays: 1, board: '#a9bca8', text: '#b02f4c', painted: true },
  'sign/amir-latin': { bays: 1, board: '#a9bca8', text: '#4a4544', painted: true },
  'sign/trianon-corner': { bays: 1, board: '#f0dfb0', text: '#2b2422', painted: true },
  'sign/trianon': { bays: 8, long: true, board: '#f3e8c9', text: '#34211f', clad: '#f0dfb0', cloth: '#522129', lights: 'node/6591808485' },
  // بنك مصر beside Metro Cinema: pale letters on dark red, in a grey frame. Street photo 9 shows it closed, with its metal doors down.
  'node/3053266391': { bays: 2, board: '#98303c', text: '#f4f0ea', clad: '#7c8186', inside: 'closed', sign: 'BANQUE MISR بنك مصر' },
  // هادر: a black sign with gold letters on pale stone, and dark wood.
  'photo/hader': { bays: 1, board: '#16171b', text: '#c9a552', clad: '#6b3a22' },
} satisfies Record<string, RealShop>));
