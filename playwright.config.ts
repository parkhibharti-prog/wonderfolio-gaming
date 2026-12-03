import { defineConfig, devices } from '@playwright/test';

const chrome = process.env.CHROME_PATH || (process.env.CI ? undefined : '/usr/bin/google-chrome');
const launch = chrome ? { executablePath: chrome } : {};
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  reporter: [['list'], ['json', { outputFile: 'test-results/e2e.json' }]],
  use: { baseURL: 'http://localhost:4173', launchOptions: launch, screenshot: 'only-on-failure' },
  webServer: { command: 'npx vite preview --port 4173 --strictPort', port: 4173, reuseExistingServer: true },
  projects: [
    { name: 'desktop-chrome', use: { ...devices['Desktop Chrome'], launchOptions: launch } },
    { name: 'android-pixel7', use: { ...devices['Pixel 7'], launchOptions: launch } },
    // iPhone viewport/UA emulated in Chromium. Real Safari/WebKit is NOT exercised here (see QA report).
    { name: 'iphone14-emulated', use: { ...devices['iPhone 14'], browserName: 'chromium', defaultBrowserType: 'chromium', launchOptions: launch } },
  ],
});
