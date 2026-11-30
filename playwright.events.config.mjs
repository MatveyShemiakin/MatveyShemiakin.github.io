import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/ophthalmology-events',
  timeout: 45000,
  expect: { timeout: 15000 },
  retries: 1,
  reporter: [['list'], ['html', { outputFolder: 'playwright-events-report', open: 'never' }]],
  use: { baseURL: 'http://127.0.0.1:8765', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: { command: 'python3 -m http.server 8765 --bind 127.0.0.1', url: 'http://127.0.0.1:8765/for-doctors/events/', reuseExistingServer: !process.env.CI, timeout: 30000 },
});
