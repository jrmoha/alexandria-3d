import type { z } from 'zod';
import { type Facades, facadesSchema } from '../shared/facades.ts';
import { type Area, areaSchema } from '../shared/schema.ts';

async function load<T>(file: string, schema: z.ZodType<T>): Promise<T> {
  const url = `${import.meta.env.BASE_URL}data/${file}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
  const result = schema.safeParse(await response.json());
  if (!result.success) throw new Error(`Map data has the wrong shape. Run "npm run data". ${result.error.message}`);
  return result.data;
}

export type World = { area: Area; facades: Facades };

export async function loadWorld(): Promise<World> {
  const [area, { facades }] = await Promise.all([load('raml.json', areaSchema), load('facades.json', facadesSchema)]);
  return { area, facades };
}
