import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

// The game isn't launched, so it's tested on a build without a domain, the only
// kind that contains it. Run: npx playwright test -c playwright.industrial-empire.config.ts
export default defineConfig({
  ...base,
  testDir: 'tests/industrial-empire',
  testIgnore: [],
  testMatch: '*.spec.ts',
  timeout: 60_000,
  use: { ...base.use, actionTimeout: 6_000, launchOptions: { ...base.use?.launchOptions, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }, baseURL: 'http://localhost:4396' },
  webServer: { command: 'npm run build && node scripts/serve.mjs dist', url: 'http://localhost:4396/en/', env: { PUBLIC_SITE_URL: '', PORT: '4396' }, reuseExistingServer: false, timeout: 120_000 },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }, grepInvert: /@phone/ },
    { name: 'phone', use: { ...devices['Pixel 7'] }, grep: /@phone|@both/ },
  ],
});
