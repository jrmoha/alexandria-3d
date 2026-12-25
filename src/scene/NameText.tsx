import { Text } from '@react-three/drei';
import arabicFont from '@fontsource/cairo/files/cairo-arabic-700-normal.woff?url';
import latinFont from '@fontsource/cairo/files/cairo-latin-700-normal.woff?url';
import { useMemo, useRef } from 'react';
import type { Group } from 'three';
import { baseDirection, layoutRuns, splitRuns } from '../shared/scriptRuns.ts';

// `characters` must be set: drei otherwise preloads the word "undefined",
// which the Arabic file lacks, and that triggers an outside font request.
const FONTS = {
  arabic: { font: arabicFont, characters: 'م' },
  latin: { font: latinFont, characters: 'A' },
};
const SPACE_EM = 0.25;

type SyncedText = { textRenderInfo: { blockBounds: [number, number, number, number] } };
type Props = { name: string; fontSize?: number; color?: string; position?: [number, number, number] };

/** One street or shop name, centered, drawn with the local Cairo files. */
export function NameText({ name, fontSize = 1, color = '#1d2b3a', position = [0, 0, 0] }: Props) {
  const group = useRef<Group>(null);
  const runs = useMemo(() => splitRuns(name), [name]);
  const direction = baseDirection(name);
  const widths = useRef(new Map<string, number>());

  const onRunSync = (index: number, text: SyncedText) => {
    const [minX, , maxX] = text.textRenderInfo.blockBounds;
    widths.current.set(`${name}/${index}`, maxX - minX);
    const measured = runs.map((_, i) => widths.current.get(`${name}/${i}`));
    if (!group.current || !measured.every((w) => w !== undefined)) return;
    const xs = layoutRuns(runs, measured, SPACE_EM * fontSize, direction);
    group.current.children.forEach((child, i) => child.position.setX(xs[i] ?? 0));
    group.current.visible = true;
  };

  return (
    <group position={position}>
      <group ref={group} visible={false}>
        {runs.map((run, i) => (
          <Text
            // oxlint-disable-next-line react/no-array-index-key -- runs never reorder within a name
            key={`${name}/${i}`}
            {...FONTS[run.script]}
            fontSize={fontSize}
            color={color}
            anchorX="left"
            anchorY="top-baseline"
            direction={direction}
            onSync={(text: SyncedText) => onRunSync(i, text)}
          >
            {run.text}
          </Text>
        ))}
      </group>
    </group>
  );
}
