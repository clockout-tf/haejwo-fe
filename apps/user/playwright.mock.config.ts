import { defineConfig } from '@playwright/test';

const resultsDirectory = process.env.E2E_RESULTS_DIR || 'test-results/mock-ui';

export default defineConfig({
  outputDir: resultsDirectory,
  testDir: './tests/mock-ui',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  reporter: [['list'], ['json', { outputFile: `${resultsDirectory}/report.json` }]],
});
