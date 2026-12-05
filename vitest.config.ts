import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// 단위·계약 테스트만 실행한다. tests/e2e는 Playwright(npm run test:e2e)가 실행한다.
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    include: ['tests/**/*.test.ts', 'operator/tests/**/*.test.ts'],
    exclude: ['tests/e2e/**', 'node_modules/**'],
  },
});
