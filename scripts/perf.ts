import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import type { Browser, BrowserContext, Page } from 'playwright';
import type { PerspectiveCamera, WebGLRenderer } from 'three';
import type { Pt } from '../src/shared/geometry.ts';
import { areaSchema } from '../src/shared/schema.ts';
import { withApp } from './browser.ts';
import { limitsFrom, type Measured, overLimits } from './budget.ts';

/** The method is described in docs/performance.md. */
const PLACES = 115;
const TURNS = [0, 120, 240];
const EYE = 1.7;
const PAGES = 3;
const HEAVIEST = 5;
const TIMED_MS = 2500;
const TEXT = /\.(?:js|css|json|html|svg)$|\/$/;

declare global {
  /** Set by src/App.tsx when the address has ?perf. */
  var sceneForChecks: { gl: WebGLRenderer; camera: PerspectiveCamera };
}

type Stand = { at: Pt; yaw: number };
type Seen = Stand & Measured;

/** Places at equal distances along all streets joined end to end, looking three ways at each. */
function stands(): Stand[] {
  const { streets } = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
  const pieces = streets.flatMap(({ line }) => line.slice(1).map((b, i) => {
    const a = line[i]!;
    return { a, b, length: Math.hypot(b[0] - a[0], b[1] - a[1]) };
  }));
  const step = pieces.reduce((sum, p) => sum + p.length, 0) / PLACES;
  const found: Stand[] = [];
  let next = step / 2;
  for (const { a, b, length } of pieces) {
    for (; next < length; next += step) {
      const k = next / length;
      const at: Pt = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
      const along = Math.atan2(a[0] - b[0], a[1] - b[1]);
      found.push(...TURNS.map((turn) => ({ at, yaw: along + (turn * Math.PI) / 180 })));
    }
    next -= length;
  }
  return found;
}

/** Turns the camera, waits until nearby details and names have changed over, and counts the heaviest frame. */
const look = (page: Page, { at, yaw }: Stand): Promise<Measured> =>
  page.evaluate(async ([x, y, z, turn]) => {
    const { gl, camera } = globalThis.sceneForChecks;
    camera.position.set(x, y, z);
    camera.rotation.set(0, turn, 0, 'YXZ');
    const start = performance.now();
    // The scene checks what is near every quarter of a second. Frames differ, because the far shadows are drawn in one
    // of every four, so the heaviest of the last 300 ms counts.
    const frames: { at: number; drawCalls: number; triangles: number }[] = [];
    let [calls, since] = [-1, start];
    while (performance.now() - start < 600 || performance.now() - since < 300) {
      await new Promise((done) => requestAnimationFrame(done));
      const now = performance.now();
      frames.push({ at: now, drawCalls: gl.info.render.calls, triangles: gl.info.render.triangles });
      while (now - frames[0]!.at > 300) frames.shift();
      const most = Math.max(...frames.map((f) => f.drawCalls));
      if (most !== calls) [calls, since] = [most, now];
      if (now - start > 10_000) throw new Error('The number of draw calls keeps changing');
    }
    return { drawCalls: calls, triangles: Math.max(...frames.map((f) => f.triangles)) };
  }, [at[0], EYE, at[1], yaw] as const);

const framesPerSecond = (page: Page): Promise<number> =>
  page.evaluate(async (ms) => {
    const { gl } = globalThis.sceneForChecks;
    const [start, first] = [performance.now(), gl.info.render.frame];
    await new Promise((done) => setTimeout(done, ms));
    return ((gl.info.render.frame - first) * 1000) / (performance.now() - start);
  }, TIMED_MS);

const limits = limitsFrom(process.argv.slice(2));
const megabytes = (bytes: number) => `${(bytes / 1e6).toFixed(2)} MB`;

/** A page of its own, ready to be moved around. */
async function open(browser: Browser | BrowserContext, url: string): Promise<Page> {
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1920, height: 1080 });
  // A fixed view, because walking would keep setting the camera. The wider lens is the one used for walking.
  await page.goto(`${url}?view=photo-1&hour=10&still&perf`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => 'sceneForChecks' in globalThis && globalThis.sceneForChecks.gl.info.render.calls > 0);
  await page.evaluate(() => {
    const { camera } = globalThis.sceneForChecks;
    camera.fov = 70;
    camera.updateProjectionMatrix();
  });
  return page;
}

await withApp(async (browser, url) => {
  const all = stands();
  // Counts don't depend on speed, so several pages share the work.
  const counted = await Promise.all(Array.from({ length: PAGES }, async (_, i) => {
    const page = await open(browser, url);
    const part: Seen[] = [];
    for (const stand of all.filter((_stand, k) => k % PAGES === i)) part.push({ ...stand, ...(await look(page, stand)) });
    await page.close();
    return part;
  }));
  const seen = counted.flat();
  const heaviest = seen.toSorted((a, b) => b.drawCalls - a.drawCalls || a.at[0] - b.at[0] || a.at[1] - b.at[1]);

  // Frame rate is timed with one page open.
  const context = await browser.newContext();
  const files: Promise<{ text: boolean; size: number }>[] = [];
  context.on('response', (response) => {
    const { pathname, protocol } = new URL(response.url());
    if (!protocol.startsWith('http')) return;
    const text = TEXT.test(pathname);
    files.push(response.body().then((body) => ({ text, size: text ? gzipSync(body).length : body.length })));
  });
  const page = await open(context, url);
  const rates: number[] = [];
  for (const stand of heaviest.slice(0, HEAVIEST)) {
    await look(page, stand);
    rates.push(await framesPerSecond(page));
  }

  // Counted last, because the letters of signs only load once the first ones are near.
  const downloaded = await Promise.all(files);
  const sum = (text: boolean) => downloaded.filter((f) => f.text === text).reduce((total, f) => total + f.size, 0);

  const most = { drawCalls: heaviest[0]!.drawCalls, triangles: Math.max(...seen.map((s) => s.triangles)) };
  const where = ({ at }: Stand) => `at ${at.map(Math.round).join(', ')}`;
  const fullest = seen.find((s) => s.triangles === most.triangles)!;
  console.log(`Views:       ${seen.length}, from ${seen.length / TURNS.length} places`);
  console.log(`Draw calls:  ${most.drawCalls} at most, ${where(heaviest[0]!)} (limit ${limits.drawCalls})`);
  console.log(`Triangles:   ${(most.triangles / 1e6).toFixed(2)} million at most, ${where(fullest)} (limit ${limits.triangles / 1e6} million)`);
  console.log(`Download:    ${megabytes(sum(true) + sum(false))}: ${megabytes(sum(true))} of code and map data, gzipped, and ${megabytes(sum(false))} of pictures and fonts`);
  console.log(`Frame rate:  ${rates.map((r) => r.toFixed(0)).join(', ')} fps in the ${HEAVIEST} heaviest views (no limit)`);
  const problems = overLimits(most, limits);
  for (const problem of problems) console.error(`OVER THE LIMIT: ${problem}`);
  console.log(problems.length ? 'FAIL' : 'PASS');
  if (problems.length) process.exitCode = 1;
});
