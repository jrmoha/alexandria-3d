import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import type { Page } from 'playwright';
import { SHOTS } from '../src/shared/views.ts';
import { withApp } from './browser.ts';

/** Nearby details and sharp letters come in a moment after the map, so a picture counts once this many in a row are equal. */
const EQUAL = 4;
const PAUSE_MS = 400;
const GIVE_UP_MS = 60_000;
/** Pictures taken at the same time. */
const PAGES = 3;

async function settled(page: Page): Promise<Buffer> {
  const end = Date.now() + GIVE_UP_MS;
  let last = await page.screenshot();
  let equal = 1;
  while (equal < EQUAL) {
    if (Date.now() > end) throw new Error('The picture keeps changing');
    await page.waitForTimeout(PAUSE_MS);
    const next = await page.screenshot();
    equal = next.equals(last) ? equal + 1 : 1;
    last = next;
  }
  return last;
}

const [name = ''] = process.argv.slice(2);
if (!/^[\w-]+$/.test(name)) {
  console.error('Give the pictures a name, with letters, numbers and dashes: npm run shots -- before');
  process.exit(1);
}
const folder = `shots/${name}`;
rmSync(folder, { recursive: true, force: true });
mkdirSync(folder, { recursive: true });

await withApp(async (browser, url) => {
  const waiting = [...SHOTS];
  await Promise.all(Array.from({ length: PAGES }, async () => {
    for (let shot = waiting.shift(); shot; shot = waiting.shift()) {
      const { file, view, hour } = shot;
      const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await page.goto(`${url}?view=${view}&hour=${hour}&still`, { waitUntil: 'networkidle' });
      await page.locator('canvas').waitFor();
      // Only the scene, without the clock and the maps.
      await page.addStyleTag({ content: 'body *:not(:has(canvas)):not(canvas) { visibility: hidden !important; }' });
      const picture = await settled(page);
      if (errors.length) throw new Error(`${file}: ${errors.join('\n')}`);
      writeFileSync(`${folder}/${file}.png`, picture);
      console.log(`${folder}/${file}.png`);
      await page.close();
    }
  }));
});
