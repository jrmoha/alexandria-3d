import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import type { Browser, BrowserContext, Page } from 'playwright';
import type { PerspectiveCamera, WebGLRenderer } from 'three';
import type { Pt } from '../src/shared/geometry.ts';
import { areaSchema } from '../src/shared/schema.ts';
import { openQuietly, withApp, withoutMultiDraw } from './browser.ts';
import { heaviest, LIMITS, limitsFrom, type Measured, problemsIn, type Seen, type Stand, START_MB, worstPlaces } from './budget.ts';

/** The method is described in docs/performance.md. */
const PLACES = 115;
/** The heaviest view can lie between the directions of a street, so every place is seen from all sides. */
const TURNS = Array.from({ length: 9 }, (_, i) => i * 40);
/** Night adds the same few draw calls everywhere, so only the heaviest places are counted again then, in smaller steps. */
const AT_NIGHT = 12;
const FINE_TURNS = Array.from({ length: 36 }, (_, i) => i * 10);
/** Nearby details change over after a jump to another place, but not after a turn. */
const WAIT_MS = { jump: 600, turn: 300 };
const DAY = 10;
const NIGHT = 22;
const EYE = 1.7;
/** Without multi-draw a view is only counted again if it takes more than this part of a limit with it. The others are far from any limit. */
const CLOSE = 0.8;
const PAGES = 4;
/** Counts are the same in a smaller picture of the same shape, and come sooner. Frame rates are timed in the full one. */
const SIZE = { counted: { width: 960, height: 540 }, timed: { width: 1920, height: 1080 } };
const HEAVIEST = { day: 5, night: 3 };
const TIMED_MS = 2500;
/** The longest waits on a busy computer: for the page to open, and for the kit files on their street. */
const PATIENCE_MS = { open: 60_000, kit: 20_000 };
/** On Saad Zaghloul Street, where every house uses the building kit. */
const KIT_STREET: Pt = [-50, 97];
const KIT_FILES = readdirSync('public/kit').length;
const TEXT = /\.(?:js|css|json|html|svg)$|\/$/;

declare global {
  /** Set by src/App.tsx when the address has ?perf. */
  var sceneForChecks: { gl: WebGLRenderer; camera: PerspectiveCamera };
}

/** A place, and the direction of its street. */
type Place = { at: Pt; along: number };

const looking = ({ at, along }: Place, turns: readonly number[]): Stand[] => turns.map((turn) => ({ at, yaw: along + (turn * Math.PI) / 180 }));

/** Places at equal distances along all streets joined end to end. */
function places(): Place[] {
  const { streets } = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
  const pieces = streets.flatMap(({ line }) => line.slice(1).map((b, i) => {
    const a = line[i]!;
    return { a, b, length: Math.hypot(b[0] - a[0], b[1] - a[1]) };
  }));
  const step = pieces.reduce((sum, p) => sum + p.length, 0) / PLACES;
  const found: Place[] = [];
  let next = step / 2;
  for (const { a, b, length } of pieces) {
    for (; next < length; next += step) {
      const k = next / length;
      const at: Pt = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
      found.push({ at, along: Math.atan2(a[0] - b[0], a[1] - b[1]) });
    }
    next -= length;
  }
  return found;
}

/** Turns the camera, waits until nearby details and names have changed over, and counts the heaviest frame. */
const look = (page: Page, { at, yaw }: Stand, wait = WAIT_MS.jump): Promise<Measured> =>
  page.evaluate(async ([x, y, z, turn, least]) => {
    const { gl, camera } = globalThis.sceneForChecks;
    camera.position.set(x, y, z);
    camera.rotation.set(0, turn, 0, 'YXZ');
    const start = performance.now();
    // The scene checks what is near every quarter of a second. Frames differ, because the far shadows are drawn in one
    // of every four, so the heaviest of the last 300 ms counts.
    const frames: { at: number; drawCalls: number; triangles: number }[] = [];
    let [calls, since] = [-1, start];
    while (performance.now() - start < least || performance.now() - since < 300) {
      await new Promise((done) => requestAnimationFrame(done));
      const now = performance.now();
      frames.push({ at: now, drawCalls: gl.info.render.calls, triangles: gl.info.render.triangles });
      while (now - frames[0]!.at > 300) frames.shift();
      const most = Math.max(...frames.map((f) => f.drawCalls));
      if (most !== calls) [calls, since] = [most, now];
      if (now - start > 10_000) throw new Error('The number of draw calls keeps changing');
    }
    return { drawCalls: calls, triangles: Math.max(...frames.map((f) => f.triangles)) };
  }, [at[0], EYE, at[1], yaw, wait] as const);

const framesPerSecond = (page: Page): Promise<number> =>
  page.evaluate(async (ms) => {
    const { gl } = globalThis.sceneForChecks;
    const [start, first] = [performance.now(), gl.info.render.frame];
    await new Promise((done) => setTimeout(done, ms));
    return ((gl.info.render.frame - first) * 1000) / (performance.now() - start);
  }, TIMED_MS);

const limits = limitsFrom(process.argv.slice(2));
/** North is where z gets smaller, and a yaw of 0 looks there. */
const compass = (yaw: number) => ['north', 'north-west', 'west', 'south-west', 'south', 'south-east', 'east', 'north-east'][((Math.round((yaw * 4) / Math.PI) % 8) + 8) % 8]!;
const megabytes = (bytes: number) => `${(bytes / 1e6).toFixed(2)} MB`;

type File = { path: string; text: boolean; size: number };
/** Keeps a list of everything that is downloaded from now on. */
function record(context: BrowserContext): Promise<File>[] {
  const files: Promise<File>[] = [];
  context.on('response', (response) => {
    const { pathname: path, protocol } = new URL(response.url());
    if (!protocol.startsWith('http')) return;
    const text = TEXT.test(path);
    const file = response.body().then((body) => ({ path, text, size: text ? gzipSync(body).length : body.length }));
    // A file that is cut off when the page closes is no error. One that somebody waits for still is.
    file.catch(() => {});
    files.push(file);
  });
  return files;
}
const isKit = (address: string) => address.includes('/kit/');
const weight = (files: readonly File[]) => files.reduce((total, f) => total + f.size, 0);

/** Opens the map like a visitor, then goes to a street with the building kit. Its files may only come there. */
async function visit(browser: Browser, url: string): Promise<{ size: number; early: number; late: number }> {
  const context = await browser.newContext();
  const files = record(context);
  // Asked for and arrived are counted apart, so a slow file that loads too early is noticed as well.
  const kit = { asked: new Set<string>(), arrived: new Set<string>() };
  context.on('request', (request) => {
    if (isKit(request.url())) kit.asked.add(request.url());
  });
  context.on('requestfinished', (request) => {
    if (isKit(request.url())) kit.arrived.add(request.url());
  });
  const page = await context.newPage();
  page.setDefaultTimeout(PATIENCE_MS.open);
  await openQuietly(page, `${url}?hour=${DAY}&still&perf`, PATIENCE_MS.open);
  await page.waitForFunction(() => 'sceneForChecks' in globalThis && globalThis.sceneForChecks.gl.info.render.calls > 0);
  // Long enough for the scene to look around a few times.
  await page.waitForTimeout(1500);
  const before = await Promise.all(files);
  const early = kit.asked.size;
  await page.evaluate(([x, z]) => globalThis.sceneForChecks.camera.position.set(x, 1.7, z), KIT_STREET);
  const giveUp = Date.now() + PATIENCE_MS.kit;
  while (kit.arrived.size < KIT_FILES && Date.now() < giveUp) await page.waitForTimeout(100);
  await context.close();
  return { size: weight(before), early, late: kit.arrived.size };
}

/** A page of its own, ready to be moved around. */
async function open(browser: Browser | BrowserContext, url: string, { hour = DAY, multiDraw = true, size = SIZE.timed } = {}): Promise<Page> {
  const page = await browser.newPage();
  if (!multiDraw) await withoutMultiDraw(page);
  page.setDefaultTimeout(PATIENCE_MS.open);
  await page.setViewportSize(size);
  // A fixed view, because walking would keep setting the camera. The wider lens is the one used for walking.
  await openQuietly(page, `${url}?view=photo-1&hour=${hour}&still&perf`, PATIENCE_MS.open);
  await page.waitForFunction(() => 'sceneForChecks' in globalThis && globalThis.sceneForChecks.gl.info.render.calls > 0);
  await page.evaluate(() => {
    const { camera } = globalThis.sceneForChecks;
    camera.fov = 70;
    camera.updateProjectionMatrix();
  });
  return page;
}

/** Counts don't depend on speed, so several pages share the work. */
async function count(browser: Browser, url: string, hour: number, all: readonly Stand[][], multiDraw = true): Promise<Seen[]> {
  const parts = await Promise.all(Array.from({ length: PAGES }, async (_, i) => {
    const page = await open(browser, url, { hour, multiDraw, size: SIZE.counted });
    if (await page.evaluate(() => globalThis.sceneForChecks.gl.extensions.has('WEBGL_multi_draw')) !== multiDraw) throw new Error(`WEBGL_multi_draw should be ${multiDraw ? 'on' : 'off'}`);
    const part: Seen[] = [];
    for (const stands of all.filter((_stands, k) => k % PAGES === i)) {
      for (const [k, stand] of stands.entries()) part.push({ ...stand, ...(await look(page, stand, k ? WAIT_MS.turn : WAIT_MS.jump)) });
    }
    await page.close();
    return part;
  }));
  return parts.flat();
}

/** Frame rates in the views with the most draw calls. */
async function rate(page: Page, seen: readonly Seen[], views: number): Promise<string> {
  const rates: number[] = [];
  for (const stand of seen.toSorted((a, b) => b.drawCalls - a.drawCalls || a.at[0] - b.at[0] || a.at[1] - b.at[1]).slice(0, views)) {
    await look(page, stand);
    rates.push(await framesPerSecond(page));
  }
  return `${rates.map((r) => r.toFixed(0)).join(', ')} fps`;
}

await withApp(async (browser, url) => {
  const all = places();
  // What is downloaded doesn't depend on speed either.
  const [day, opened] = await Promise.all([count(browser, url, DAY, all.map((p) => looking(p, TURNS))), visit(browser, url)]);
  const worst = new Set(worstPlaces(day, AT_NIGHT).map((at) => at.join()));
  const heavy = all.filter((p) => worst.has(p.at.join())).map((p) => looking(p, FINE_TURNS));
  const night = await count(browser, url, NIGHT, heavy);
  // Some browsers can't draw many things in one call, and get the building kit in another way.
  const near = night.filter((s) => s.drawCalls > CLOSE * LIMITS.drawCalls || s.triangles > CLOSE * LIMITS.triangles);
  const again = heavy.map(([first]) => (near.length ? near : night).filter(({ at }) => at.join() === first!.at.join())).filter((stands) => stands.length);
  const plain = await count(browser, url, NIGHT, again, false);

  // Frame rate is timed with one page open.
  const dark = await open(browser, url, { hour: NIGHT });
  const nightRate = await rate(dark, night, HEAVIEST.night);
  await dark.close();
  const context = await browser.newContext();
  const files = record(context);
  const page = await open(context, url);
  const dayRate = await rate(page, day, HEAVIEST.day);

  // Counted last, because the letters of signs only load once the first ones are near.
  const downloaded = await Promise.all(files);
  const sum = (text: boolean) => weight(downloaded.filter((f) => f.text === text));
  await context.close();

  const where = ({ at, yaw }: Stand) => `at ${at.map(Math.round).join(', ')} looking ${compass(yaw)}`;
  console.log(`Views:       ${day.length} by day from ${all.length} places, and ${night.length} at night from the ${worst.size} heaviest. ${plain.length} of those again without WEBGL_multi_draw`);
  const problems = problemsIn({ 'by day': day, 'at night': night, 'without multi-draw': plain }, limits);
  for (const [name, seen] of [['By day', day], ['At night', night], ['Without it', plain]] as const) {
    const { drawCalls, triangles } = heaviest(seen);
    console.log(`${name}:`.padEnd(13) + `${drawCalls.drawCalls} draw calls at most, ${where(drawCalls)} (limit ${limits.drawCalls})`);
    console.log(' '.repeat(13) + `${(triangles.triangles / 1e6).toFixed(2)} million triangles at most, ${where(triangles)} (limit ${limits.triangles / 1e6} million)`);
  }
  console.log(`Download:    ${megabytes(sum(true) + sum(false))}: ${megabytes(sum(true))} of code and map data, gzipped, and ${megabytes(sum(false))} of pictures and fonts`);
  console.log(`Frame rate:  ${dayRate} in the ${HEAVIEST.day} heaviest views by day, ${nightRate} in the ${HEAVIEST.night} heaviest at night (no limit)`);
  console.log(`At the start: ${megabytes(opened.size)}, with ${opened.early} files of the building kit (limit ${START_MB} MB and 0 files). On its street: ${opened.late} of ${KIT_FILES}`);
  if (opened.size > START_MB * 1e6) problems.push(`${megabytes(opened.size)} at the start, and the limit is ${START_MB} MB`);
  if (opened.early) problems.push('the building kit is loaded where the map opens');
  if (opened.late !== KIT_FILES) problems.push(`only ${opened.late} of ${KIT_FILES} kit files are loaded on their street`);
  for (const problem of problems) console.error(`OVER THE LIMIT: ${problem}`);
  console.log(problems.length ? 'FAIL' : 'PASS');
  if (problems.length) process.exitCode = 1;
});
