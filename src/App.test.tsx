import { readFileSync } from 'node:fs';
import { renderToString } from 'react-dom/server';
import { afterEach, expect, test, vi } from 'vitest';
import { App } from './App.tsx';
import { loadWorld } from './state/loadArea.ts';

afterEach(() => vi.unstubAllGlobals());

test('app shows a loading message first', () => {
  expect(renderToString(<App />)).toContain('Loading Alexandria');
});

test('loadWorld accepts the built map and rejects bad data', async () => {
  vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync(`public/data/${url.split('/').at(-1)}`, 'utf8')));
  expect((await loadWorld()).area.buildings.length).toBeGreaterThan(60);
  vi.stubGlobal('fetch', async () => new Response('{}'));
  await expect(loadWorld()).rejects.toThrow(/wrong shape/);
  vi.stubGlobal('fetch', async () => new Response('', { status: 404 }));
  await expect(loadWorld()).rejects.toThrow(/404/);
});
