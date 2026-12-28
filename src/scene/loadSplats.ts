import type { SparkRenderer, SplatMesh } from '@sparkjsdev/spark';
import type { WebGLRenderer } from 'three';
import type { Scan } from '../shared/scans.ts';

export type Splats = { spark: SparkRenderer; mesh: SplatMesh };
type Spark = Pick<typeof import('@sparkjsdev/spark'), 'SparkRenderer' | 'SplatMesh'>;

/** Its own file of about 1 MB, downloaded only when this runs. */
const download = (): Promise<Spark> => import('@sparkjsdev/spark');

export function drop({ spark, mesh }: Splats) {
  mesh.dispose();
  spark.dispose();
}

/** Loads a scan and what draws it. When anything fails it gives null, and the modeled building stays. */
export async function loadSplats(renderer: WebGLRenderer, scan: Pick<Scan, 'id' | 'file'>, load = download): Promise<Splats | null> {
  try {
    const { SparkRenderer, SplatMesh } = await load();
    const mesh = new SplatMesh({ url: `${import.meta.env.BASE_URL}scans/${scan.file}` });
    try {
      await mesh.initialized;
    } catch (e) {
      mesh.dispose();
      throw e;
    }
    return { mesh, spark: new SparkRenderer({ renderer }) };
  } catch (e) {
    console.warn(`The scan "${scan.id}" could not be loaded, so the modeled building stays.`, e);
    return null;
  }
}
