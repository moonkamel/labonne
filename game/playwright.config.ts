import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  use: { ...devices['iPhone 13 landscape'], baseURL: 'http://localhost:4173/labonne/', trace: 'off' },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: { command: 'npm run preview', url: 'http://localhost:4173/labonne/', reuseExistingServer: true },
});
