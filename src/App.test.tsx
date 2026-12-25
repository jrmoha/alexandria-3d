import { readFileSync } from 'node:fs';
import { renderToString } from 'react-dom/server';
import { afterEach, expect, test, vi } from 'vitest';
import { App } from './App.tsx';
import { loadArea } from './state/loadArea.ts';

afterEach(() => vi.unstubAllGlobals());

test('app shows a loading message first', () => {
  expect(renderToString(<App />)).toContain('Loading Alexandria');
});

test('loadArea accepts the built map and rejects bad data', async () => {
  const map = readFileSync('public/data/raml.json', 'utf8');
  vi.stubGlobal('fetch', async () => new Response(map));
  expect((await loadArea()).buildings.length).toBeGreaterThan(60);
  vi.stubGlobal('fetch', async () => new Response('{}'));
  await expect(loadArea()).rejects.toThrow(/wrong shape/);
  vi.stubGlobal('fetch', async () => new Response('', { status: 404 }));
  await expect(loadArea()).rejects.toThrow(/404/);
});
