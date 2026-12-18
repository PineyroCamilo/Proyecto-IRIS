import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

// PixelFit isn't launched, so it's tested on a build without a domain, the only
// kind that contains it. `npm run test:e2e` checks that production doesn't.
export default defineConfig({
  ...base,
  testIgnore: [],
  testMatch: 'pixelfit.spec.ts',
  use: { ...base.use, baseURL: 'http://localhost:4398' },
  webServer: { command: 'npm run build && node scripts/serve.mjs dist', url: 'http://localhost:4398/en/', env: { PUBLIC_SITE_URL: '', PORT: '4398' }, reuseExistingServer: false, timeout: 120_000 },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }, grepInvert: /@phone/ },
    { name: 'phone', use: { ...devices['Pixel 7'] }, grep: /@phone/ },
  ],
});
