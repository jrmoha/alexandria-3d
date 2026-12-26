import { Text } from '@react-three/drei';
import arabicFont from '@fontsource/cairo/files/cairo-arabic-700-normal.woff?url';
import latinFont from '@fontsource/cairo/files/cairo-latin-700-normal.woff?url';
import { useLayoutEffect, useMemo, useRef } from 'react';
import type { Group } from 'three';
import { baseDirection, layoutRuns, type Run, splitRuns } from '../shared/scriptRuns.ts';

// `characters` must be set: drei otherwise preloads the word "undefined",
// which the Arabic file lacks, and that triggers an outside font request.
export const FONTS = {
  arabic: { font: arabicFont, characters: 'م' },
  latin: { font: latinFont, characters: 'A' },
};
export const SPACE_EM = 0.25;

/** Width of each piece of text at size 1, shared by all labels. */
const widths = new Map<string, number>();
const widthKey = (run: Run) => `${run.script}:${run.text}`;

type SyncedText = { text: string; textRenderInfo: { blockBounds: [number, number, number, number] } | null };
type DrawnText = { textRenderInfo?: { parameters: { text: string } } | null };
type Props = {
  name: string;
  fontSize?: number;
  color?: string;
  position?: [number, number, number];
  /** The text shrinks to fit this width. */
  maxWidth?: number;
  /** Called when the letters are really on screen. */
  onShown?: () => void;
};

/** One street or shop name, centered, drawn with the local Cairo files. */
export function NameText({ name, fontSize = 1, color = '#1d2b3a', position = [0, 0, 0], maxWidth = Infinity, onShown }: Props) {
  const group = useRef<Group>(null);
  const runs = useMemo(() => splitRuns(name), [name]);
  const direction = baseDirection(name);

  const arrange = () => {
    if (!group.current) return;
    const known = runs.map((run) => widths.get(widthKey(run)));
    // A reused label still holds its old text for a moment. It stays hidden until the new one is drawn.
    const drawn = group.current.children as unknown as DrawnText[];
    const ready = known.every((w) => w !== undefined) && runs.every((run, i) => drawn[i]?.textRenderInfo?.parameters.text === run.text);
    group.current.visible = ready;
    if (!ready) return;
    onShown?.();
    const spaces = runs.filter((r) => r.spaceBefore).length * SPACE_EM;
    const total = known.reduce((a, b) => a + b, spaces);
    const scale = Math.min(fontSize, maxWidth / total);
    group.current.scale.setScalar(scale);
    const xs = layoutRuns(runs, known, SPACE_EM, direction);
    group.current.children.forEach((child, i) => child.position.setX(xs[i] ?? 0));
  };
  useLayoutEffect(arrange);

  const onRunSync = (run: Run, text: SyncedText) => {
    // A reused label can report the text it had before.
    if (text.text !== run.text || !text.textRenderInfo) return;
    const [minX, , maxX] = text.textRenderInfo.blockBounds;
    widths.set(widthKey(run), maxX - minX);
    arrange();
  };

  return (
    <group position={position}>
      <group ref={group}>
        {runs.map((run, i) => (
          <Text
            // oxlint-disable-next-line react/no-array-index-key -- slots are reused on purpose
            key={`${run.script}/${i}`}
            {...FONTS[run.script]}
            fontSize={1}
            color={color}
            anchorX="left"
            anchorY="top-baseline"
            direction={direction}
            onSync={(text: SyncedText) => onRunSync(run, text)}
          >
            {run.text}
          </Text>
        ))}
      </group>
    </group>
  );
}
