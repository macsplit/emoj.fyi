import { defineConfig, devices } from '@playwright/test';

const port = 8034;
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  use: { baseURL: `http://127.0.0.1:${port}` },
  projects: [
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'phone', use: devices['Pixel 7'] },
  ],
  webServer: { command: 'node server.mjs', env: { PORT: String(port) }, port, reuseExistingServer: false },
});
