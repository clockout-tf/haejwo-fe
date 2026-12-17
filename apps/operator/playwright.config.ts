import { defineConfig } from '@playwright/test';

const resultsDirectory = process.env.E2E_RESULTS_DIR || 'test-results/operator';

export default defineConfig({
  outputDir: resultsDirectory,
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  use: {
    baseURL: process.env.E2E_OPERATOR_BASE_URL || 'http://localhost:3150',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
  reporter: [
    ['list'],
    ['json', { outputFile: `${resultsDirectory}/report.json` }],
    ['html', { open: 'never' }],
  ],
});
