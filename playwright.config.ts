import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  outputDir: 'test-results',
  use: {
    browserName: 'chromium',
    baseURL: 'http://127.0.0.1:45252/grans-inbox/',
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 45252 --strictPort --base /grans-inbox/',
    url: 'http://127.0.0.1:45252/grans-inbox/',
    reuseExistingServer: false,
  },
});
