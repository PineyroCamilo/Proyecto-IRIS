import { defineConfig, devices } from '@playwright/test';

// Tests run against a production-like build on a reserved example domain.
// `npm run test:e2e` builds it into dist/; run `npm run build` again afterwards for staging.
export default defineConfig({
  testDir: 'tests/e2e',
  testIgnore: ['pixelfit.spec.ts', 'abaco.spec.ts'],
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  timeout: 45_000,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4399', trace: 'retain-on-failure', launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {} },
  webServer: {
    command: 'npm run build && node scripts/serve.mjs dist',
    url: 'http://localhost:4399/en/',
    env: { PUBLIC_SITE_URL: 'https://iris.example', PORT: '4399' },
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } }],
});
