// Screenshot a whole Firefox window, address bar and tabs included, on a hidden display.
//   npm run window -- '🦊🍂☀️/💬Hello' [out.png]     this code, on a temporary server
//   npm run window -- https://emoj.fyi/ [out.png]    any site
// Playwright alone only captures the page. Needs xvfb and ImageMagick. Set DARK=1 for dark mode.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, resolve } from 'node:path';
import { firefox } from '@playwright/test';
import { toPath } from '../grammar.mjs';
import { handle } from '../server.mjs';

const [what = '', out = 'test-results/window.png'] = process.argv.slice(2);
const file = resolve(out);
const env = { ...process.env, GDK_BACKEND: 'x11', MOZ_ENABLE_WAYLAND: '0' };
delete env.WAYLAND_DISPLAY; // stay off the real desktop

setTimeout(() => { console.error('Gave up after 40 seconds.'); process.exit(1); }, 40_000).unref();

let server, browser;
try {
  let url = what;
  if (!/^https?:/.test(what)) {
    server = createServer(handle).listen(0, '127.0.0.1');
    await new Promise((ok) => server.once('listening', ok));
    url = `http://127.0.0.1:${server.address().port}${toPath(what)}`;
  }
  browser = await firefox.launch({ headless: false, env });
  const page = await browser.newPage({ viewport: null, colorScheme: process.env.DARK ? 'dark' : 'light' });
  await page.goto(url);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500); // let the browser's own interface catch up
  mkdirSync(dirname(file), { recursive: true });
  execFileSync('import', ['-window', 'root', '-trim', '+repage', file], { env });
  console.log(file);
} finally {
  await browser?.close();
  server?.closeAllConnections();
  server?.close();
}
