import { defineConfig } from '@playwright/test';

const enabledSuites = [
  ['E2E_PUBLIC_TEMPLATE_CATALOG', '**/public-template-catalog.spec.ts'],
  ['E2E_COMPANY_COPY', '**/company-copy.spec.ts'],
  ['E2E_COMPANY_REVIEW', '**/company-review.spec.ts'],
  ['E2E_COMPANY_OWNERSHIP', '**/company-ownership.spec.ts'],
  ['E2E_COMPANY_VACANCY', '**/company-vacancy.spec.ts'],
  ['E2E_COMPANY_UPDATE', '**/company-update.spec.ts'],
  ['E2E_REPORT_EDITOR', '**/report-editor.spec.ts'],
  ['E2E_REPORT_EDIT_RECOVERY', '**/report-edit-recovery.spec.ts'],
  ['E2E_TEMPLATE_REGISTRATION', '**/template-registration.spec.ts'],
] as const;
const publicCatalog = process.env.E2E_PUBLIC_TEMPLATE_CATALOG === '1';
const ignoredSuites = enabledSuites
  .filter(([flag]) => process.env[flag] !== '1')
  .map(([, pattern]) => pattern);
const resultsDirectory =
  process.env.E2E_RESULTS_DIR ||
  (publicCatalog
    ? 'test-results/public-catalog'
    : process.env.E2E_OPS_ALLOW_MUTATIONS === '1'
      ? 'test-results/operator'
      : 'test-results/member');

export default defineConfig({
  outputDir: resultsDirectory,
  testDir: './tests/e2e',
  testIgnore: ignoredSuites,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:3000',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
  reporter: [['list'], ['json', { outputFile: `${resultsDirectory}/report.json` }]],
});
