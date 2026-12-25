import { type Area, areaSchema } from '../shared/schema.ts';

export async function loadArea(url = `${import.meta.env.BASE_URL}data/raml.json`): Promise<Area> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
  const result = areaSchema.safeParse(await response.json());
  if (!result.success) throw new Error(`Map data has the wrong shape. Run "npm run data". ${result.error.message}`);
  return result.data;
}
