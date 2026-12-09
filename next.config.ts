import path from 'node:path';
import type { NextConfig } from 'next';

const memberContract = path.resolve(process.cwd(), 'src/shared/api/generated');

const staticExport = process.env.HAEJWO_STATIC_EXPORT === 'true';

if (staticExport && process.env.NEXT_PUBLIC_LOCAL_TEST_LOGIN !== 'false') {
  throw new Error('정적 배포에서는 NEXT_PUBLIC_LOCAL_TEST_LOGIN=false가 필요합니다.');
}

const config: NextConfig = {
  output: staticExport ? 'export' : 'standalone',
  trailingSlash: staticExport,
  skipTrailingSlashRedirect: staticExport,
  images: {
    unoptimized: staticExport,
  },
  env: {
    HAEJWO_STATIC_EXPORT: String(staticExport),
  },
  turbopack: {
    resolveAlias: {
      '@/shared/api/generated': memberContract,
    },
  },
  webpack(configuration) {
    configuration.resolve.alias['@/shared/api/generated'] = memberContract;
    return configuration;
  },
};
export default config;
