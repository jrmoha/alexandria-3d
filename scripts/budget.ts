export type Measured = { drawCalls: number; triangles: number };

/** The most any place on the map may take. Raising one is Mostafa's decision. */
export const LIMITS: Measured = { drawCalls: 200, triangles: 8_000_000 };

/** Megabytes a visitor gets where the map opens. The building kit is only loaded near a street that uses it. */
export const START_MB = 2.7;

/** `--draw-calls 100` and `--triangles 5000000` set a stricter limit for one run. They can't loosen it. */
export function limitsFrom(args: readonly string[]): Measured {
  const limits = { ...LIMITS };
  for (let i = 0; i < args.length; i += 2) {
    const key = ({ '--draw-calls': 'drawCalls', '--triangles': 'triangles' } as const)[args[i]!];
    const value = Number(args[i + 1]);
    if (!key || !(value > 0)) throw new Error(`Unknown option: ${args.slice(i, i + 2).join(' ')}`);
    if (value > LIMITS[key]) throw new Error(`${args[i]} can only be lower than ${LIMITS[key]}`);
    limits[key] = value;
  }
  return limits;
}

/** Where something was counted, and which way the camera looked. */
export type Stand = { at: readonly [x: number, z: number]; yaw: number };
export type Seen = Stand & Measured;

/** The heaviest view of a list, once by draw calls and once by triangles. */
export const heaviest = (seen: readonly Seen[]): Record<keyof Measured, Seen> => {
  const by = (key: keyof Measured) => seen.reduce((most, s) => (s[key] > most[key] ? s : most));
  return { drawCalls: by('drawCalls'), triangles: by('triangles') };
};

/** The places to look at again at night: in turns the next one with the most draw calls and the next with the most triangles. */
export function worstPlaces(seen: readonly Seen[], count: number): Seen['at'][] {
  const ranked = (['drawCalls', 'triangles'] as const).map((key) => seen.toSorted((a, b) => b[key] - a[key] || a.at[0] - b.at[0] || a.at[1] - b.at[1]));
  const found = new Map<string, Seen['at']>();
  for (let i = 0; i < seen.length; i++) {
    for (const list of ranked) if (found.size < count) found.set(list[i]!.at.join(), list[i]!.at);
  }
  return [...found.values()];
}

/** What is over the limit in any of the lists, in words. Each list fails on its own. */
export const problemsIn = (lists: Readonly<Record<string, readonly Seen[]>>, limits: Measured): string[] =>
  Object.entries(lists).flatMap(([name, seen]) => {
    const { drawCalls, triangles } = heaviest(seen);
    return overLimits({ drawCalls: drawCalls.drawCalls, triangles: triangles.triangles }, limits).map((problem) => `${name} ${problem}`);
  });

/** What is over the limit, in words. Empty when all is well. */
export function overLimits(most: Measured, limits: Measured): string[] {
  const over = (name: string, value: number, limit: number) =>
    value <= limit ? [] : [`${value.toLocaleString('en')} ${name}, and the limit is ${limit.toLocaleString('en')}`];
  return [...over('draw calls', most.drawCalls, limits.drawCalls), ...over('triangles', most.triangles, limits.triangles)];
}
