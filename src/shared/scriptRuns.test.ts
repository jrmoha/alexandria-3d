import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, test } from 'vitest';
import { baseDirection, layoutRuns, scriptOf, splitRuns } from './scriptRuns.ts';

/** Code points in a .woff file's format 4 cmap (the basic plane). */
function fontCodePoints(script: string): Set<number> {
  const file = readFileSync(`node_modules/@fontsource/cairo/files/cairo-${script}-700-normal.woff`);
  const found = new Set<number>();
  for (let i = 0; i < file.readUInt16BE(12); i++) {
    const entry = 44 + i * 20;
    if (file.toString('latin1', entry, entry + 4) !== 'cmap') continue;
    const offset = file.readUInt32BE(entry + 4);
    const packed = file.readUInt32BE(entry + 8);
    const raw = file.subarray(offset, offset + packed);
    const cmap = packed < file.readUInt32BE(entry + 12) ? inflateSync(raw) : raw;
    for (let j = 0; j < cmap.readUInt16BE(2); j++) {
      const table = cmap.readUInt32BE(8 + j * 8);
      if (cmap.readUInt16BE(table) !== 4) continue;
      const segX2 = cmap.readUInt16BE(table + 6);
      for (let s = 0; s < segX2; s += 2) {
        const end = cmap.readUInt16BE(table + 14 + s);
        for (let c = cmap.readUInt16BE(table + 16 + segX2 + s); c <= end; c++) found.add(c);
      }
    }
  }
  return found;
}

test.each(['arabic', 'latin'] as const)('every allowed %s character is in its font file', (script) => {
  const font = fontCodePoints(script);
  const missing: string[] = [];
  let checked = 0;
  for (let c = 0; c < 0xffff; c++) {
    if (scriptOf(String.fromCharCode(c)) !== script) continue;
    checked++;
    if (!font.has(c)) missing.push(c.toString(16));
  }
  expect(checked).toBeGreaterThan(50);
  expect(missing).toEqual([]);
});

describe('splitRuns', () => {
  test('keeps an Arabic name whole', () => {
    expect(splitRuns('محطة الرمل')).toEqual([
      { script: 'arabic', text: 'محطة الرمل', spaceBefore: false },
    ]);
  });
  test('splits mixed names and western digits', () => {
    expect(splitRuns('مقهى Delta 24')).toEqual([
      { script: 'arabic', text: 'مقهى', spaceBefore: false },
      { script: 'latin', text: 'Delta 24', spaceBefore: true },
    ]);
  });
  test('drops characters neither font has', () => {
    expect(splitRuns(' ☕ 中 ')).toEqual([]);
  });
});

test('baseDirection follows the first letter', () => {
  expect(baseDirection('24 شارع')).toBe('rtl');
  expect(baseDirection('Cafe مقهى')).toBe('ltr');
  expect(baseDirection('24')).toBe('ltr');
});

test('layoutRuns puts the first run on the right for rtl', () => {
  const runs = splitRuns('مقهى Delta');
  expect(layoutRuns(runs, [4, 5], 1, 'rtl')).toEqual([1, -5]);
  expect(layoutRuns(runs, [4, 5], 1, 'ltr')).toEqual([-5, 0]);
});
