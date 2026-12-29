import { type Browser, chromium } from 'playwright';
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
