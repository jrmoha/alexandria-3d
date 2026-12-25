export type Script = 'arabic' | 'latin';
export type Run = { script: Script; text: string; spaceBefore: boolean };

// Only characters the bundled Cairo files really contain. Anything else would
// make the text library download a fallback font from an outside server.
// scriptRuns.test.ts checks these against the font files.
const ARABIC = /[\u060C\u061B\u061F\u0621-\u063A\u0640-\u064A\u0660-\u0669\u067E\u0686\u06A4\u06A9\u06AF\u06CC]|[\u064B-\u0652]|\u0670/;
const LATIN = /[\u0021-\u007E\u00A1-\u00AC\u00AE-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2026]/;

export function scriptOf(char: string): Script | null {
  if (ARABIC.test(char)) return 'arabic';
  if (LATIN.test(char)) return 'latin';
  return null;
}

/** Splits a name into single-font pieces, in reading order. Unsupported characters are dropped. */
export function splitRuns(name: string): Run[] {
  const runs: Run[] = [];
  let space = false;
  for (const char of name.normalize('NFC')) {
    if (/\s/.test(char)) {
      space = true;
      continue;
    }
    const script = scriptOf(char);
    if (!script) continue;
    const last = runs.at(-1);
    if (last?.script === script) last.text += (space ? ' ' : '') + char;
    else runs.push({ script, text: char, spaceBefore: space && runs.length > 0 });
    space = false;
  }
  return runs;
}

/** Direction of the first letter, as in the Unicode bidi algorithm. */
export function baseDirection(name: string): 'rtl' | 'ltr' {
  const first = /\p{L}/u.exec(name)?.[0];
  return first !== undefined && /\p{Script=Arabic}/u.test(first) ? 'rtl' : 'ltr';
}

/** Left edge of each run, with the whole name centered on 0. */
export function layoutRuns(
  runs: readonly Run[],
  widths: readonly number[],
  spaceWidth: number,
  direction: 'rtl' | 'ltr',
): number[] {
  let cursor = 0;
  const starts = runs.map((run, i) => {
    if (run.spaceBefore) cursor += spaceWidth;
    const start = cursor;
    cursor += widths[i] ?? 0;
    return start;
  });
  const total = cursor;
  return starts.map((start, i) =>
    direction === 'ltr' ? start - total / 2 : total / 2 - start - (widths[i] ?? 0),
  );
}
