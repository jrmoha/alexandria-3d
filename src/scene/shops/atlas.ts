import { CanvasTexture, SRGBColorSpace } from 'three';
import { FLAT, type Flat, type Room, ROOMS } from './kinds.ts';

/**
 * Drawings of what is inside each kind of shop. First come the back walls, then the things
 * standing just behind the glass, on a clear background, and last the flat doors and windows.
 */
export const COLUMNS = 4;
/** Rows of back walls, which is also the number of rows of goods. */
export const ROOM_ROWS = Math.ceil(ROOMS.length / COLUMNS);
export const ROWS = ROOM_ROWS * 2 + 1;
const CELL = 512;
type Pen = CanvasRenderingContext2D;

/** Always the same random numbers, so the drawings never change. */
function dice(seed: number) {
  let n = seed;
  return (from: number, to: number) => {
    n = (Math.imul(n, 1103515245) + 12345) & 0x7fffffff;
    return from + ((n >>> 8) % 10000) / 10000 * (to - from);
  };
}
type Dice = ReturnType<typeof dice>;
const one = <T,>(list: readonly T[], roll: Dice): T => list[Math.floor(roll(0, list.length - 0.001))]!;

const rect = (c: Pen, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};
const shape = (c: Pen, color: string, points: [number, number][]) => {
  c.fillStyle = color;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
};
const round = (c: Pen, color: string, x: number, y: number, rx: number, ry = rx) => {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
};
/** Shelves at equal distances on a back wall: the lowest line of the first one, the way to the next, and how many. The shader gives every shop its own order of them. */
export const SHELVES: Partial<Record<Room, readonly [first: number, pitch: number, count: number]>> = {
  shoes: [88, 64, 7], pharmacy: [98, 60, 5], grocery: [82, 64, 7], bakery: [128, 78, 3], books: [74, 64, 7], bags: [112, 96, 4], homeware: [100, 90, 5], bicycles: [214, 68, 3],
};
const shelfRows = (room: Room): number[] => {
  const [first, pitch, count] = SHELVES[room]!;
  return Array.from({ length: count }, (_, i) => first + i * pitch);
};
/** Shelves across the wall, with `put` called along each one. */
function shelves(c: Pen, rows: number[], board: string, put: (x: number, y: number) => number) {
  for (const y of rows) {
    for (let x = 18; x < 490;) x += put(x, y);
    rect(c, 'rgba(0,0,0,0.35)', 10, y + 8, 492, 10);
    rect(c, board, 10, y, 492, 9);
  }
}

const CLOTH = ['#20242c', '#7c1f2a', '#d8d2c4', '#2f4a6d', '#8a8f92', '#b98b4a', '#3d5a45', '#e9e6df', '#51344f', '#a34a35'];
const PACKS = ['#c8372d', '#e0a526', '#2f6fa8', '#3e8a4c', '#e8e2d2', '#7a3b80', '#d9672b', '#1f8a8a'];

function shirt(c: Pen, color: string, x: number, y: number, w: number, h: number) {
  shape(c, color, [[x, y + 6], [x + w * 0.35, y], [x + w * 0.65, y], [x + w, y + 6], [x + w * 0.96, y + h], [x + w * 0.04, y + h]]);
  rect(c, 'rgba(0,0,0,0.18)', x + w * 0.7, y + 8, w * 0.22, h - 10);
}
function shoe(c: Pen, color: string, x: number, y: number, w: number) {
  shape(c, color, [[x, y], [x, y - w * 0.42], [x + w * 0.35, y - w * 0.4], [x + w * 0.62, y - w * 0.18], [x + w, y - w * 0.1], [x + w, y]]);
  rect(c, '#e8e0cf', x, y - 2, w, 3);
}
/** The parts of a figure that material.ts paints, see there. */
const [TOP, BELOW, FIGURE, STAND] = ['#ff0000', '#00ff00', '#0000ff', '#000088'];
function mannequin(c: Pen, x: number, wears: 'trousers' | 'dress' | 'skirt') {
  round(c, FIGURE, x, 150, 17, 23);
  rect(c, FIGURE, x - 7, 168, 14, 22);
  shape(c, FIGURE, [[x - 50, 200], [x - 38, 200], [x - 42, 318], [x - 54, 318]]);
  shape(c, FIGURE, [[x + 50, 200], [x + 38, 200], [x + 42, 318], [x + 54, 318]]);
  if (wears !== 'trousers') for (const by of [-26, 8]) rect(c, FIGURE, x + by, 400, 18, 80);
  // Long sleeves with the skirt.
  if (wears === 'skirt') for (const s of [-1, 1]) shape(c, TOP, [[x + s * 50, 198], [x + s * 36, 198], [x + s * 40, 296], [x + s * 55, 296]]);
  shape(c, TOP, [[x - 48, 196], [x - 16, 184], [x + 16, 184], [x + 48, 196], [x + 44, 246], [x + 32, 240], [x + 34, 312], [x - 34, 312], [x - 32, 240], [x - 44, 246]]);
  if (wears === 'dress') shape(c, TOP, [[x - 34, 296], [x + 34, 296], [x + 58, 430], [x - 58, 430]]);
  else if (wears === 'skirt') shape(c, BELOW, [[x - 34, 306], [x + 34, 306], [x + 42, 412], [x - 42, 412]]);
  else shape(c, BELOW, [[x - 34, 308], [x + 34, 308], [x + 34, 478], [x + 8, 478], [x, 345], [x - 8, 478], [x - 34, 478]]);
  rect(c, 'rgba(0,0,0,0.16)', x + 12, 192, 20, wears === 'dress' ? 230 : wears === 'skirt' ? 218 : 280);
  rect(c, FIGURE, x - 26, 478, 18, 12);
  rect(c, FIGURE, x + 8, 478, 18, 12);
  round(c, STAND, x, 494, 48, 8);
}
function wheel(c: Pen, x: number, y: number, r: number) {
  c.strokeStyle = 'rgba(200,205,208,0.75)';
  c.lineWidth = 1.5;
  c.beginPath();
  for (let k = 0; k < 9; k++) {
    const [dx, dy] = [Math.cos((k * Math.PI) / 9) * r, Math.sin((k * Math.PI) / 9) * r];
    c.moveTo(x - dx, y - dy);
    c.lineTo(x + dx, y + dy);
  }
  c.stroke();
  c.strokeStyle = '#1b1c1e';
  c.lineWidth = r * 0.13;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
  round(c, '#9aa0a4', x, y, r * 0.1);
}
/** A bicycle seen from the side, standing on `y`, with wheels of radius `r`. */
function bicycle(c: Pen, color: string, x: number, y: number, r: number) {
  const at = (u: number, v: number): [number, number] => [x + u * r, y - v * r];
  const line = (stroke: string, width: number, ...points: [number, number][]) => {
    c.strokeStyle = stroke;
    c.lineWidth = width * r;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    points.forEach(([u, v], i) => (i ? c.lineTo(...at(u, v)) : c.moveTo(...at(u, v))));
    c.stroke();
  };
  wheel(c, ...at(0, 1), r * 0.93);
  wheel(c, ...at(2.9, 1), r * 0.93);
  line(color, 0.1, [0, 1], [0.95, 2.25], [2.45, 2.35], [1.3, 0.95], [0, 1]);
  line(color, 0.1, [0.85, 2.55], [1.3, 0.95]);
  line(color, 0.1, [2.35, 2.7], [2.9, 1]);
  line('#26282b', 0.1, [2.2, 2.95], [2.35, 2.7], [2.75, 2.85]);
  line('#26282b', 0.2, [0.6, 2.62], [1.1, 2.62]);
  round(c, '#3a3d40', ...at(1.3, 0.95), r * 0.22);
}

const BACK: Record<Room, (c: Pen, roll: Dice) => void> = {
  cafe(c, roll) {
    rect(c, '#7a5334', 0, 0, 512, 512);
    for (let x = 0; x < 512; x += 42) rect(c, 'rgba(0,0,0,0.16)', x, 0, 3, 512);
    for (const x of [40, 200, 360]) {
      rect(c, '#1d1a18', x, 60, 116, 92);
      for (let y = 76; y < 140; y += 13) rect(c, '#d9cfb8', x + 12, y, roll(40, 90), 4);
    }
    shelves(c, [218, 278], '#3b2415', (x, y) => {
      round(c, one(['#f1ece0', '#c9b79a', '#8c3b2a'], roll), x + 10, y - 11, 9, 11);
      return 26;
    });
    rect(c, '#e8d9b8', 0, 330, 512, 14);
    rect(c, '#4b2f1c', 0, 344, 512, 168);
    rect(c, '#b9bec0', 60, 262, 120, 68);
    rect(c, '#2a2c2e', 72, 290, 96, 26);
    rect(c, '#dfe8ea', 280, 270, 170, 60);
    for (let x = 290; x < 440; x += 28) round(c, one(['#a86a34', '#d6a45c', '#5d3218'], roll), x + 8, 318, 12, 8);
  },
  clothes(c, roll) {
    rect(c, '#d9d2c4', 0, 0, 512, 512);
    for (const y of [64, 280]) {
      rect(c, '#6d7174', 14, y, 484, 6);
      for (let x = 24; x < 478;) {
        const w = roll(16, 24);
        shirt(c, one(CLOTH, roll), x, y + 6, w, roll(130, 172));
        x += w * 0.8;
      }
    }
    rect(c, '#b9ae98', 0, 470, 512, 42);
  },
  shoes(c, roll) {
    rect(c, '#cdbfa6', 0, 0, 512, 512);
    shelves(c, shelfRows('shoes'), '#f2ecdf', (x, y) => {
      shoe(c, one(['#1c1a19', '#5b3420', '#8a5a34', '#c9c4ba', '#6d1f22', '#27354a', '#b99468'], roll), x, y, 38);
      return 48;
    });
  },
  pharmacy(c, roll) {
    rect(c, '#eef2ee', 0, 0, 512, 512);
    rect(c, '#2f9a5a', 0, 0, 512, 34);
    shelves(c, shelfRows('pharmacy'), '#c9d2cc', (x, y) => {
      const [w, h] = [roll(12, 26), roll(18, 44)];
      rect(c, one(['#ffffff', '#d7e6f1', '#8fc3da', '#e2bf5a', '#d9705f', '#7fb58c', '#f0f0ec'], roll), x, y - h, w, h);
      rect(c, 'rgba(30,60,90,0.4)', x + 3, y - h * 0.6, w - 6, 3);
      return w + 3;
    });
    rect(c, '#ffffff', 0, 372, 512, 140);
    rect(c, '#2f9a5a', 236, 402, 40, 84);
    rect(c, '#2f9a5a', 214, 424, 84, 40);
  },
  grocery(c, roll) {
    rect(c, '#b8b2a2', 0, 0, 512, 512);
    shelves(c, shelfRows('grocery'), '#8f959a', (x, y) => {
      const [w, h] = [roll(12, 30), roll(24, 48)];
      const color = one(PACKS, roll);
      if (roll(0, 1) > 0.6) {
        round(c, color, x + 7, y - 14, 7, 14);
        rect(c, color, x + 4, y - 40, 6, 20);
        return 17;
      }
      rect(c, color, x, y - h, w, h);
      rect(c, 'rgba(255,255,255,0.55)', x + 3, y - h * 0.65, w - 6, h * 0.25);
      return w + 2;
    });
  },
  bakery(c, roll) {
    rect(c, '#e2c795', 0, 0, 512, 512);
    rect(c, '#a8432f', 0, 0, 512, 40);
    shelves(c, shelfRows('bakery'), '#8a5a30', (x, y) => {
      const w = roll(30, 52);
      round(c, one(['#b9742f', '#c98a42', '#94551f', '#d9a45a'], roll), x + w / 2, y - 12, w / 2, 14);
      round(c, 'rgba(255,235,190,0.35)', x + w / 2 - 3, y - 17, w / 4, 5);
      return w * 0.86;
    });
    rect(c, '#efe6d2', 0, 340, 512, 172);
    for (let x = 0; x < 512; x += 64) rect(c, 'rgba(120,80,40,0.25)', x, 340, 2, 172);
  },
  cases(c, roll) {
    rect(c, '#2a2e35', 0, 0, 512, 512);
    for (const x of [16, 184, 352]) {
      rect(c, '#dfe9ee', x, 60, 144, 270);
      for (let y = 100; y < 330; y += 46) {
        rect(c, '#9fb0b8', x, y + 20, 144, 4);
        for (let k = x + 8; k < x + 130; k += 19) rect(c, one(['#15181c', '#3b4a63', '#b79b5a', '#8d9499', '#f5f5f2'], roll), k, y - 6, 12, 25);
      }
    }
    rect(c, '#e9edf0', 0, 372, 512, 12);
    rect(c, '#454b55', 0, 384, 512, 128);
    rect(c, '#4d9ad0', 40, 12, 432, 34);
  },
  hotel(c) {
    rect(c, '#d8c7a4', 0, 0, 512, 512);
    for (const x of [0, 128, 256, 384]) rect(c, 'rgba(120,90,50,0.22)', x, 0, 5, 512);
    for (const x of [36, 452]) {
      rect(c, '#efe6d2', x - 16, 30, 40, 460);
      rect(c, '#b08d4a', x - 22, 30, 52, 14);
      rect(c, '#b08d4a', x - 22, 470, 52, 14);
    }
    rect(c, '#5a3420', 130, 110, 252, 150);
    for (let y = 122; y < 250; y += 22) for (let x = 142; x < 372; x += 24) rect(c, y % 4 ? '#8a5a34' : '#7a4c2a', x, y, 18, 16);
    for (const [i, x] of [168, 256, 344].entries()) {
      round(c, '#f6f2e6', x, 76, 21);
      rect(c, '#2a2420', x - 1, 60, 3, 17);
      rect(c, '#2a2420', x, 75, 6 + i * 4, 3);
    }
    rect(c, '#efe6d2', 100, 328, 312, 14);
    rect(c, '#6d3f24', 112, 342, 288, 140);
    rect(c, '#b08d4a', 112, 352, 288, 5);
  },
  bank(c) {
    rect(c, '#e6eaec', 0, 0, 512, 512);
    rect(c, '#1f4f86', 0, 36, 512, 70);
    for (const x of [24, 194, 364]) {
      rect(c, '#c3d6e0', x, 180, 126, 150);
      rect(c, '#1f4f86', x, 164, 126, 18);
      rect(c, '#f4f6f6', x + 34, 210, 58, 74);
      rect(c, '#8a9aa3', x + 46, 296, 34, 30);
    }
    rect(c, '#f7f8f8', 0, 330, 512, 14);
    rect(c, '#9aa9b2', 0, 344, 512, 168);
  },
  books(c, roll) {
    rect(c, '#6a4a30', 0, 0, 512, 512);
    shelves(c, shelfRows('books'), '#8a6242', (x, y) => {
      const [w, h] = [roll(6, 14), roll(34, 50)];
      rect(c, one(['#7a2a28', '#24476b', '#2f5b40', '#c9b58a', '#d8d2c2', '#93662e', '#4a3357', '#1f2226'], roll), x, y - h, w, h);
      rect(c, 'rgba(255,235,180,0.5)', x + 2, y - h * 0.8, w - 4, 3);
      return w + 1;
    });
  },
  cinema(c) {
    rect(c, '#5e1518', 0, 0, 512, 512);
    for (let x = 0; x < 512; x += 32) {
      rect(c, 'rgba(0,0,0,0.28)', x, 0, 12, 512);
      rect(c, 'rgba(255,150,120,0.14)', x + 18, 0, 6, 512);
    }
    rect(c, '#c79a3c', 0, 40, 512, 10);
    rect(c, '#2b1712', 150, 200, 212, 312);
    rect(c, '#f0d79a', 176, 232, 160, 120);
    rect(c, '#c79a3c', 150, 188, 212, 16);
  },
  gowns(c, roll) {
    rect(c, '#e8dfd6', 0, 0, 512, 512);
    for (const x of [30, 270]) {
      rect(c, '#c9b79a', x, 40, 212, 6);
      for (let k = 0; k < 6; k++) {
        const color = one(['#b98f9d', '#8b2f3b', '#d9c7a3', '#4a6f86', '#f3ede4', '#5c4a73'], roll);
        const left = x + 6 + k * 34;
        shape(c, color, [[left + 8, 48], [left + 22, 48], [left + 20, 110], [left + 36, 330], [left - 6, 330], [left + 10, 110]]);
      }
    }
    rect(c, '#cdbfa8', 0, 440, 512, 72);
  },
  food(c, roll) {
    rect(c, '#e9e4d6', 0, 0, 512, 512);
    for (let y = 200; y < 330; y += 22) for (let x = (y / 22) % 2 ? 0 : 20; x < 512; x += 44) rect(c, 'rgba(160,60,40,0.35)', x, y, 40, 19);
    rect(c, '#a3231c', 0, 40, 512, 118);
    for (const x of [18, 142, 266, 390]) {
      rect(c, '#f6efdc', x, 52, 104, 94);
      round(c, one(['#c98a42', '#8d4a24', '#d9a45a'], roll), x + 52, 88, 34, 20);
      round(c, one(['#4f8a3a', '#c8372d', '#e8d9a8'], roll), x + 58, 82, 16, 8);
      rect(c, '#a3231c', x + 20, 126, 64, 8);
    }
    rect(c, '#c9cfd1', 60, 190, 92, 140);
    shape(c, '#8a4f28', [[84, 206], [128, 206], [118, 318], [96, 318]]);
    rect(c, '#dfe3e4', 0, 330, 512, 16);
    rect(c, '#9fa7aa', 0, 346, 512, 166);
  },
  bags(c, roll) {
    rect(c, '#d3c8b4', 0, 0, 512, 512);
    shelves(c, [...shelfRows('bags'), 490], '#f0e9da', (x, y) => {
      const [w, h] = [roll(40, 58), roll(34, 48)];
      const color = one(['#1d1b1a', '#7a4526', '#b5793f', '#8a2530', '#c9b796', '#3a4a5c'], roll);
      c.strokeStyle = color;
      c.lineWidth = 5;
      c.beginPath();
      c.arc(x + w / 2, y - h, w * 0.26, Math.PI, 0);
      c.stroke();
      rect(c, color, x, y - h, w, h);
      rect(c, 'rgba(230,200,120,0.8)', x + w / 2 - 4, y - h * 0.7, 8, 6);
      return w + 16;
    });
  },
  homeware(c, roll) {
    rect(c, '#dcd8cc', 0, 0, 512, 512);
    shelves(c, shelfRows('homeware'), '#a99a80', (x, y) => {
      const color = one(['#c8d0d2', '#b4472f', '#e9e4d6', '#3f7f8a', '#d9a53a', '#8f979a'], roll);
      const pick2 = roll(0, 3);
      if (pick2 < 1) {
        rect(c, color, x, y - 34, 46, 34);
        rect(c, '#3a3d3f', x + 46, y - 28, 14, 5);
        rect(c, '#3a3d3f', x + 20, y - 41, 7, 7);
        return 66;
      }
      if (pick2 < 2) {
        round(c, color, x + 22, y - 22, 20, 22);
        return 48;
      }
      rect(c, color, x, y - 52, 24, 52);
      return 30;
    });
  },
  bicycles(c, roll) {
    rect(c, '#d9d6cd', 0, 0, 512, 512);
    rect(c, '#a81f28', 0, 0, 512, 30);
    for (const x of [62, 160, 258, 356, 452]) {
      wheel(c, x, 92, 42);
      rect(c, '#6d7174', x - 2, 34, 4, 18);
    }
    shelves(c, shelfRows('bicycles'), '#8f959a', (x, y) => {
      const [w, h] = [roll(20, 44), roll(18, 42)];
      rect(c, one(PACKS, roll), x, y - h, w, h);
      rect(c, 'rgba(255,255,255,0.6)', x + 4, y - h * 0.65, w - 8, h * 0.25);
      return w + roll(3, 12);
    });
    rect(c, '#b9b4a8', 0, 440, 512, 72);
  },
  office(c, roll) {
    rect(c, '#cfd0c8', 0, 0, 512, 512);
    for (const [i, x] of [30, 190, 350].entries()) {
      rect(c, '#f4f2ea', x, 70, 130, 176);
      rect(c, ['#3f8fb5', '#d0903f', '#4c8a5a'][i]!, x + 8, 78, 114, 104);
      shape(c, ['#e3cf9a', '#8a5a34', '#2f5d3a'][i]!, [[x + 8, 182], [x + 48, roll(120, 140)], [x + 84, 160], [x + 122, 134], [x + 122, 182]]);
      for (let y = 196; y < 238; y += 12) rect(c, '#7c8288', x + 14, y, roll(60, 100), 4);
    }
    rect(c, '#7b5637', 70, 344, 372, 14);
    rect(c, '#5d3f28', 84, 358, 344, 122);
    rect(c, '#22262b', 150, 286, 84, 54);
    rect(c, '#22262b', 186, 340, 12, 6);
    rect(c, '#9aa7ad', 0, 480, 512, 32);
  },
};

const FRONT: Record<Room, (c: Pen, roll: Dice) => void> = {
  cafe(c) {
    for (const x of [130, 390]) {
      rect(c, '#e9e2d2', x - 66, 352, 132, 12);
      rect(c, '#2b2522', x - 5, 364, 10, 128);
      rect(c, '#2b2522', x - 34, 488, 68, 9);
      round(c, '#f7f4ec', x - 22, 344, 12, 9);
      round(c, '#7c2f22', x + 24, 340, 8, 13);
      for (const s of [-1, 1]) {
        rect(c, '#6b4024', x + s * 88 - 5, 300, 10, 194);
        rect(c, '#6b4024', x + s * 74 - 20, 402, 40, 9);
        rect(c, '#6b4024', x + s * 60 - 4, 408, 8, 86);
      }
    }
  },
  // Each figure in its own third, because material.ts puts them in another order in every shop.
  clothes(c) {
    mannequin(c, 85, 'trousers');
    mannequin(c, 256, 'dress');
    mannequin(c, 427, 'skirt');
  },
  shoes(c, roll) {
    for (const [i, y] of [350, 410, 470].entries()) {
      const inset = 70 - i * 32;
      rect(c, '#efe9dc', inset, y, 512 - inset * 2, 10);
      rect(c, '#c9bfa9', inset + 8, y + 10, 496 - inset * 2, 50);
      for (let x = inset + 14; x < 440 - inset; x += 66) shoe(c, one(['#1c1a19', '#6d3a20', '#a87443', '#7a1f27', '#d8d4ca'], roll), x, y, 50);
    }
  },
  pharmacy(c, roll) {
    rect(c, '#f6f8f5', 20, 420, 472, 80);
    rect(c, '#2f9a5a', 20, 420, 472, 10);
    for (let x = 34; x < 460;) {
      const [w, h] = [roll(20, 40), roll(30, 74)];
      rect(c, one(['#ffffff', '#cfe3ef', '#e7c15c', '#e08373', '#8cc39b'], roll), x, 420 - h, w, h);
      rect(c, 'rgba(30,70,110,0.45)', x + 4, 420 - h * 0.6, w - 8, 5);
      x += w + roll(6, 26);
    }
  },
  grocery(c, roll) {
    for (const x of [14, 182, 350]) {
      const color = one(['#d8462f', '#e8a22a', '#6fa53a', '#d9762b', '#8b2f4a'], roll);
      for (let k = 0; k < 26; k++) round(c, color, x + roll(16, 132), roll(384, 414), 14);
      for (let k = 0; k < 9; k++) round(c, 'rgba(255,255,255,0.25)', x + roll(20, 128), roll(380, 400), 4);
      rect(c, '#9a6b3c', x, 410, 148, 84);
      for (const y of [434, 462]) rect(c, '#6b4826', x, y, 148, 5);
    }
  },
  bakery(c, roll) {
    rect(c, '#6b4226', 16, 440, 480, 60);
    rect(c, 'rgba(225,238,240,0.28)', 16, 330, 480, 110);
    for (const y of [384, 438]) {
      rect(c, '#d9dcd8', 16, y, 480, 4);
      for (let x = 30; x < 470; x += 34) {
        round(c, one(['#c98a42', '#f0dfc0', '#7a3b22', '#e6b85c', '#b8485a'], roll), x + 12, y - 9, 14, 10);
      }
    }
    rect(c, '#efeadd', 16, 324, 480, 7);
  },
  cases(c, roll) {
    for (const [x, y] of [[40, 380], [200, 340], [360, 390]] as const) {
      rect(c, '#f3f3f0', x, y, 112, 512 - y);
      rect(c, '#c5cacc', x + 88, y, 24, 512 - y);
      for (let k = 0; k < 3; k++) rect(c, one(['#14171b', '#b99c58', '#51617a', '#d6d9da'], roll), x + 12 + k * 30, y - 38, 18, 38);
    }
  },
  hotel(c) {
    for (const x of [96, 416]) {
      rect(c, '#7c2f2b', x - 56, 382, 112, 70);
      rect(c, '#93403a', x - 66, 404, 24, 62);
      rect(c, '#93403a', x + 42, 404, 24, 62);
      rect(c, '#3a2418', x - 52, 466, 10, 28);
      rect(c, '#3a2418', x + 42, 466, 10, 28);
    }
  },
  bank(c) {
    rect(c, '#2b4f7c', 24, 236, 112, 264);
    rect(c, '#b9d7e6', 44, 262, 72, 54);
    rect(c, '#d9dfe2', 44, 330, 72, 34);
    rect(c, '#15263c', 48, 380, 64, 9);
    for (const x of [230, 330, 430]) {
      rect(c, '#b08d4a', x, 380, 8, 112);
      round(c, '#b08d4a', x + 4, 374, 10);
      rect(c, '#b08d4a', x - 18, 490, 44, 7);
    }
    for (const x of [234, 334]) shape(c, '#7a2028', [[x, 392], [x + 50, 424], [x + 100, 392], [x + 100, 402], [x + 50, 436], [x, 402]]);
  },
  books(c, roll) {
    for (const y of [372, 452]) {
      rect(c, '#8a6242', 24, y, 464, 12);
      for (let x = 36; x < 450; x += 52) {
        const color = one(['#8a2a2a', '#25507a', '#2f6a48', '#e4d6ac', '#c98a2f', '#5c3f6e', '#efece2'], roll);
        rect(c, color, x, y - 58, 40, 58);
        rect(c, 'rgba(255,255,255,0.7)', x + 7, y - 48, 26, 8);
        rect(c, 'rgba(0,0,0,0.2)', x + 7, y - 30, 26, 4);
      }
    }
    rect(c, '#6a4a30', 24, 464, 464, 40);
  },
  cinema(c, roll) {
    for (const x of [30, 366]) {
      rect(c, '#c79a3c', x - 8, 180, 132, 250);
      rect(c, one(['#22384f', '#4a2233'], roll), x, 188, 116, 234);
      round(c, '#e0b088', x + 40, 260, 22, 28);
      round(c, '#c78f6a', x + 78, 280, 20, 26);
      rect(c, '#e8d9a0', x + 12, 350, 92, 18);
      rect(c, '#d9482f', x + 20, 380, 76, 12);
    }
  },
  gowns(c) {
    // A wide skirt, a narrow one with long sleeves, and one that ends at the knee.
    const cuts: [x: number, waist: number, hem: number, wide: number][] = [[85, 34, 496, 72], [256, 27, 496, 34], [427, 32, 404, 56]];
    for (const [x, waist, hem, wide] of cuts) {
      round(c, FIGURE, x, 118, 15, 21);
      rect(c, FIGURE, x - 6, 134, 12, 26);
      shape(c, FIGURE, [[x - 38, 176], [x - 14, 158], [x + 14, 158], [x + 38, 176], [x + 28, 196], [x - 28, 196]]);
      if (hem < 450) {
        for (const by of [-20, 8]) rect(c, FIGURE, x + by, hem - 4, 12, 92);
        round(c, STAND, x, 498, 40, 7);
      }
      if (wide < 40) for (const s of [-1, 1]) shape(c, TOP, [[x + s * 36, 176], [x + s * 24, 184], [x + s * 32, 300], [x + s * 42, 298]]);
      shape(c, TOP, [[x - 28, 186], [x - 10, 196], [x + 10, 196], [x + 28, 186], [x + 20, 262], [x + waist, 330], [x + wide, hem], [x - wide, hem], [x - waist, 330], [x - 20, 262]]);
      const fold = wide / 72;
      for (const by of [-30, -8, 16, 38]) shape(c, 'rgba(0,0,0,0.13)', [[x + by * 0.4 * fold, 280], [x + (by + 8) * fold, hem], [x + by * fold, hem]]);
      shape(c, 'rgba(255,255,255,0.22)', [[x - 14, 200], [x - 4, 200], [x - 22 * fold, hem], [x - 44 * fold, hem]]);
    }
  },
  food(c, roll) {
    rect(c, '#b7bec0', 20, 392, 300, 108);
    rect(c, 'rgba(225,238,240,0.35)', 20, 336, 300, 56);
    for (let x = 34; x < 300; x += 34) round(c, one(['#c98a42', '#4f8a3a', '#c8372d', '#efe2b8', '#7a3b22'], roll), x + 10, 382, 14, 9);
    rect(c, '#a3231c', 20, 410, 300, 26);
    for (const x of [376, 452]) {
      rect(c, '#3a3d3f', x - 3, 420, 7, 76);
      round(c, '#a3231c', x, 416, 25, 8);
    }
  },
  bags(c, roll) {
    for (const [x, y] of [[36, 420], [196, 370], [356, 420]] as const) {
      rect(c, '#f0e9da', x, y, 120, 512 - y);
      const color = one(['#1d1b1a', '#8a4d2a', '#a32c38', '#c29a62'], roll);
      c.strokeStyle = color;
      c.lineWidth = 7;
      c.beginPath();
      c.arc(x + 60, y - 62, 26, Math.PI, 0);
      c.stroke();
      shape(c, color, [[x + 16, y - 62], [x + 104, y - 62], [x + 112, y], [x + 8, y]]);
      rect(c, 'rgba(235,205,130,0.9)', x + 53, y - 46, 14, 9);
    }
  },
  homeware(c, roll) {
    for (const [x, n] of [[60, 5], [210, 3], [370, 6]] as const) {
      for (let k = 0; k < n; k++) {
        const w = 108 - k * 9;
        rect(c, one(['#c8d0d2', '#b4472f', '#e4dfd0', '#3f7f8a', '#aab2b4'], roll), x + (108 - w) / 2, 470 - k * 30, w, 27);
      }
    }
    rect(c, '#a99a80', 20, 497, 472, 10);
  },
  bicycles(c) {
    bicycle(c, '#2f6fa8', 66, 498, 52);
    bicycle(c, '#c2262f', 292, 502, 56);
  },
  office(c, roll) {
    for (const x of [70, 440]) {
      shape(c, '#a5583a', [[x - 26, 440], [x + 26, 440], [x + 19, 498], [x - 19, 498]]);
      for (let k = 0; k < 13; k++) {
        const lean = roll(-62, 62);
        shape(c, one(['#2f6b3a', '#3f8247', '#265a31'], roll), [[x - 5, 440], [x + lean, 440 - roll(80, 160)], [x + 6, 440]]);
      }
    }
  },
};

const DOORS: Record<Flat, (c: Pen) => void> = {
  // A prayer room on the ground floor: a dark carved door between cut stone and red brick.
  mosque(c) {
    rect(c, '#cbbd9f', 0, 40, 512, 472);
    for (let y = 40, row = 0; y < 512; y += 24, row++) {
      for (let x = row % 2 ? -30 : 0; x < 512; x += 62) rect(c, row * 7 % 3 ? '#c2b293' : '#d6c9ad', x + 1, y + 1, 58, 21);
    }
    for (let y = 40, row = 0; y < 512; y += 48, row++) for (const x of [96, 372]) {
      rect(c, '#a9623f', row % 2 ? x : x + 10, y, 36, 46);
      for (let k = 8; k < 46; k += 9) rect(c, '#874a2e', row % 2 ? x : x + 10, y + k, 36, 2);
    }
    rect(c, '#3a2015', 140, 96, 232, 416);
    for (const x of [152, 260]) {
      rect(c, '#2a160e', x, 108, 100, 404);
      for (const y of [120, 218, 316, 414]) {
        rect(c, '#452718', x + 10, y, 80, 84);
        c.strokeStyle = '#6b4128';
        c.lineWidth = 4;
        for (const turn of [0, Math.PI / 4]) {
          c.save();
          c.translate(x + 50, y + 42);
          c.rotate(turn);
          c.strokeRect(-19, -19, 38, 38);
          c.restore();
        }
      }
    }
    for (const x of [246, 262]) rect(c, '#b9b2a2', x, 330, 5, 34);
    rect(c, '#b7ab92', 130, 496, 252, 16);
  },
  garage(c) {
    rect(c, '#b3a88f', 0, 0, 512, 512);
    for (let k = 0; k < 4; k++) {
      rect(c, k % 2 ? '#56706a' : '#5f7a73', 24 + k * 116, 30, 116, 482);
      rect(c, '#3d524d', 24 + k * 116, 30, 5, 482);
      for (const y of [60, 214, 368]) {
        rect(c, 'rgba(255,255,255,0.12)', 42 + k * 116, y, 82, 5);
        rect(c, 'rgba(0,0,0,0.16)', 42 + k * 116, y + 5, 82, 118);
      }
    }
    for (const x of [244, 262]) rect(c, '#23292a', x, 280, 7, 46);
  },
  // Two casements behind an iron grille.
  barred(c) {
    rect(c, '#8f8571', 0, 0, 512, 512);
    for (const x of [26, 266]) {
      rect(c, '#1c2428', x, 22, 220, 468);
      rect(c, '#36464e', x, 22, 220, 150);
      rect(c, '#8f8571', x, 168, 220, 14);
      rect(c, 'rgba(255,255,255,0.07)', x + 16, 200, 70, 270);
    }
    for (let x = 14; x < 512; x += 53) {
      rect(c, '#2b2d2d', x, 0, 13, 512);
      rect(c, '#4d504e', x, 0, 4, 512);
    }
    for (const y of [26, 176, 326, 470]) rect(c, '#2b2d2d', 0, y, 512, 15);
  },
  // Closed wooden shutters, in greys: the material adds the color of the building's other shutters.
  shutters(c) {
    rect(c, '#d2d2d2', 0, 0, 512, 512);
    for (const x of [34, 278]) for (const [from, to] of [[34, 236], [272, 478]] as const) {
      rect(c, '#6f6f6f', x, from, 200, to - from);
      for (let y = from + 4; y < to - 10; y += 22) {
        rect(c, '#e6e6e6', x + 5, y, 190, 9);
        rect(c, '#a4a4a4', x + 5, y + 9, 190, 6);
      }
    }
    rect(c, '#4a4a4a', 252, 0, 8, 512);
    for (const y of [70, 430]) for (const x of [0, 482]) rect(c, '#555555', x, y, 30, 16);
  },
};

/** The sheet of drawings, or nothing in tests, which have no canvas. */
export function shopAtlas(): CanvasTexture | null {
  const canvas = globalThis.document?.createElement('canvas');
  const pen = canvas?.getContext('2d');
  if (!canvas || !pen) return null;
  canvas.width = COLUMNS * CELL;
  canvas.height = ROWS * CELL;
  const sheets = [
    ...ROOMS.map((k, i) => ({ draw: BACK[k], i })),
    ...ROOMS.map((k, i) => ({ draw: FRONT[k], i: i + ROOM_ROWS * COLUMNS })),
    ...FLAT.map((k, i) => ({ draw: DOORS[k], i: i + ROOM_ROWS * 2 * COLUMNS })),
  ];
  sheets.forEach(({ draw, i }) => {
    pen.save();
    pen.translate((i % COLUMNS) * CELL, Math.floor(i / COLUMNS) * CELL);
    pen.beginPath();
    pen.rect(0, 0, CELL, CELL);
    pen.clip();
    draw(pen, dice(i * 77 + 5));
    pen.restore();
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
