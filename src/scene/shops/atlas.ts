import { CanvasTexture, SRGBColorSpace } from 'three';
import { SHOP_KINDS, type ShopKind } from './plan.ts';

/**
 * Drawings of what is inside each kind of shop. The upper two rows hold the back walls, and the lower two
 * the things standing just behind the glass, on a clear background.
 */
export const COLUMNS = 4;
const CELL = 512;
type Pen = CanvasRenderingContext2D;
type Drawn = Exclude<ShopKind, 'closed' | 'entry'>;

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
function mannequin(c: Pen, x: number, top: string, bottom: string, dress: boolean) {
  const skin = '#d9cdbb';
  round(c, skin, x, 150, 17, 23);
  rect(c, skin, x - 7, 168, 14, 22);
  shape(c, skin, [[x - 50, 200], [x - 38, 200], [x - 42, 318], [x - 54, 318]]);
  shape(c, skin, [[x + 50, 200], [x + 38, 200], [x + 42, 318], [x + 54, 318]]);
  shape(c, top, [[x - 48, 196], [x - 16, 184], [x + 16, 184], [x + 48, 196], [x + 44, 246], [x + 32, 240], [x + 34, 312], [x - 34, 312], [x - 32, 240], [x - 44, 246]]);
  if (dress) shape(c, top, [[x - 34, 296], [x + 34, 296], [x + 58, 430], [x - 58, 430]]);
  else {
    shape(c, bottom, [[x - 34, 308], [x + 34, 308], [x + 34, 478], [x + 8, 478], [x, 345], [x - 8, 478], [x - 34, 478]]);
  }
  rect(c, 'rgba(0,0,0,0.16)', x + 12, 192, 20, dress ? 230 : 280);
  rect(c, skin, x - 26, 478, 18, 12);
  rect(c, skin, x + 8, 478, 18, 12);
  round(c, '#6e6a63', x, 494, 48, 8);
}

const BACK: Record<Drawn, (c: Pen, roll: Dice) => void> = {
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
    shelves(c, [88, 152, 216, 280, 344, 408, 472], '#f2ecdf', (x, y) => {
      shoe(c, one(['#1c1a19', '#5b3420', '#8a5a34', '#c9c4ba', '#6d1f22', '#27354a', '#b99468'], roll), x, y, 38);
      return 48;
    });
  },
  pharmacy(c, roll) {
    rect(c, '#eef2ee', 0, 0, 512, 512);
    rect(c, '#2f9a5a', 0, 0, 512, 34);
    shelves(c, [98, 158, 218, 278, 338], '#c9d2cc', (x, y) => {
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
    shelves(c, [82, 146, 210, 274, 338, 402, 466], '#8f959a', (x, y) => {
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
    shelves(c, [128, 206, 284], '#8a5a30', (x, y) => {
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

const FRONT: Record<Drawn, (c: Pen, roll: Dice) => void> = {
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
  clothes(c, roll) {
    mannequin(c, 90, one(CLOTH, roll), '#2b3547', false);
    mannequin(c, 256, '#8d2733', '#8d2733', true);
    mannequin(c, 420, '#d9d3c5', '#3b342c', false);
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

/** The sheet of drawings, or nothing in tests, which have no canvas. */
export function shopAtlas(): CanvasTexture | null {
  const canvas = globalThis.document?.createElement('canvas');
  const pen = canvas?.getContext('2d');
  if (!canvas || !pen) return null;
  canvas.width = COLUMNS * CELL;
  canvas.height = COLUMNS * CELL;
  SHOP_KINDS.forEach((kind, i) => {
    if (kind === 'closed' || kind === 'entry') return;
    for (const [row, draw] of [[0, BACK[kind]], [2, FRONT[kind]]] as const) {
      pen.save();
      pen.translate((i % COLUMNS) * CELL, (Math.floor(i / COLUMNS) + row) * CELL);
      pen.beginPath();
      pen.rect(0, 0, CELL, CELL);
      pen.clip();
      draw(pen, dice(i * 77 + row + 5));
      pen.restore();
    }
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
