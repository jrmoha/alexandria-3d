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

/** What is over the limit, in words. Empty when all is well. */
export function overLimits(most: Measured, limits: Measured): string[] {
  const over = (name: string, value: number, limit: number) =>
    value <= limit ? [] : [`${value.toLocaleString('en')} ${name}, and the limit is ${limit.toLocaleString('en')}`];
  return [...over('draw calls', most.drawCalls, limits.drawCalls), ...over('triangles', most.triangles, limits.triangles)];
}
