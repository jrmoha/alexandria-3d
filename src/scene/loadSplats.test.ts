import type { WebGLRenderer } from 'three';
import { afterEach, expect, test, vi } from 'vitest';
import { loadSplats } from './loadSplats.ts';

afterEach(() => vi.restoreAllMocks());

const renderer = {} as WebGLRenderer;
const scan = { id: 'test', file: 'test.spz' };
type Load = NonNullable<Parameters<typeof loadSplats>[2]>;

/** Stands in for Spark, which needs a browser. */
function fake(initialized: () => Promise<unknown>) {
  const disposed = vi.fn();
  const urls: string[] = [];
  class SplatMesh {
    initialized = initialized();
    dispose = disposed;
    constructor({ url }: { url: string }) {
      urls.push(url);
    }
  }
  class SparkRenderer {
    kind = 'spark';
  }
  return { load: (async () => ({ SplatMesh, SparkRenderer })) as unknown as Load, disposed, urls };
}

test('a scan is loaded from the scans folder', async () => {
  const { load, urls } = fake(async () => {});
  expect(await loadSplats(renderer, scan, load)).not.toBeNull();
  expect(urls[0]).toMatch(/scans\/test\.spz$/);
});

test('nothing is shown when Spark or the scan file fails to load', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(await loadSplats(renderer, scan, () => Promise.reject(new Error('offline')))).toBeNull();
  const { load, disposed } = fake(() => Promise.reject(new Error('404')));
  expect(await loadSplats(renderer, scan, load)).toBeNull();
  expect(disposed).toHaveBeenCalledOnce();
  expect(warn).toHaveBeenCalledTimes(2);
});
