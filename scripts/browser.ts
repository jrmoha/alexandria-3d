import { type Browser, type BrowserContext, chromium, type Page, type Request } from 'playwright';
import { preview } from 'vite';

/** Serves the built app and opens a browser that draws with the graphics card. Both close when `work` ends. */
export async function withApp(work: (browser: Browser, url: string) => Promise<void>): Promise<void> {
  const server = await preview({ preview: { port: 4199, host: '127.0.0.1' }, logLevel: 'warn' });
  try {
    const url = server.resolvedUrls?.local[0];
    if (!url) throw new Error('The built app has no address');
    // The full browser, because the small headless one draws without the graphics card.
    const browser = await chromium.launch({
      channel: 'chromium',
      args: process.platform === 'darwin' ? ['--use-angle=metal'] : [],
    });
    try {
      await work(browser, url);
    } finally {
      await browser.close();
    }
  } finally {
    await server.close();
  }
}

/** Makes new pages act like a browser without this extension, where the building kit is drawn in a few parts. */
export async function withoutMultiDraw(pages: Page | BrowserContext): Promise<void> {
  await pages.addInitScript(() => {
    const { getExtension, getSupportedExtensions } = WebGL2RenderingContext.prototype;
    const hidden = 'WEBGL_multi_draw';
    WebGL2RenderingContext.prototype.getExtension = function (this: WebGL2RenderingContext, name: string) {
      return name === hidden ? null : getExtension.call(this, name as never);
    } as typeof getExtension;
    WebGL2RenderingContext.prototype.getSupportedExtensions = function () {
      return getSupportedExtensions.call(this)?.filter((name) => name !== hidden) ?? null;
    };
  });
}

/** Moments of 50 ms without a download, one after the other, until a page counts as loaded. */
const QUIET = 10;
/**
 * Opens an address and waits until nothing has been downloading for half a second. Playwright's own `networkidle` also waits for
 * scripts that the page makes in memory for its workers, and it sometimes never hears that they are done.
 */
export async function openQuietly(page: Page, address: string, timeout = 30_000): Promise<void> {
  const busy = new Set<Request>();
  let quiet = 0;
  const starts = (request: Request) => {
    if (!request.url().startsWith('http')) return;
    busy.add(request);
    quiet = 0;
  };
  const ends = (request: Request) => {
    if (busy.delete(request)) quiet = 0;
  };
  page.on('request', starts).on('requestfinished', ends).on('requestfailed', ends);
  // A timer of our own, because a page that is stuck never answers.
  let timer: NodeJS.Timeout | undefined;
  const tooLong = new Promise<never>((_, fail) => {
    timer = setTimeout(() => fail(new Error(`${address} isn't ready after ${timeout / 1000} seconds. Still downloading: ${[...busy].map((r) => r.url()).join(', ') || 'nothing'}`)), timeout);
  });
  const ready = async () => {
    await page.goto(address, { waitUntil: 'load', timeout });
    while (quiet < QUIET) {
      // Counted by the page, because one that is busy building the scene hasn't asked for everything yet.
      await page.evaluate(() => new Promise((done) => setTimeout(done, 50)));
      quiet = busy.size ? 0 : quiet + 1;
    }
  };
  try {
    await Promise.race([ready(), tooLong]);
  } finally {
    clearTimeout(timer);
  }
  page.off('request', starts).off('requestfinished', ends).off('requestfailed', ends);
}
