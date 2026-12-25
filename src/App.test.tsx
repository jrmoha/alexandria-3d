import { renderToString } from 'react-dom/server';
import { expect, test } from 'vitest';
import { App } from './App.tsx';

test('app renders its canvas container', () => {
  expect(renderToString(<App />)).toContain('<canvas');
});
