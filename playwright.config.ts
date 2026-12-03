import { defineConfig } from '@playwright/test';

const resultsDirectory =
  process.env.E2E_OPS_ALLOW_MUTATIONS === '1' ? 'test-results/operator' : 'test-results/member';

export default defineConfig({
  outputDir: resultsDirectory,
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:3000',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
  reporter: [['list'], ['json', { outputFile: resultsDirectory + '/report.json' }]],
});
