/** Options in the web address: ?hour=22 sets the clock, and ?still stops everything that moves. */
export function readAddress(search: string | undefined): { hour: number | null; still: boolean } {
  const params = new URLSearchParams(search);
  const text = params.get('hour')?.trim();
  const hour = text ? Number(text) : Number.NaN;
  return { hour: hour >= 0 && hour <= 24 ? hour : null, still: params.has('still') };
}

export const address = readAddress(globalThis.location?.search);
