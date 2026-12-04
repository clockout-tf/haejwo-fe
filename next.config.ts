import path from 'node:path';
import type { NextConfig } from 'next';

const memberContract = path.resolve(process.cwd(), 'src/shared/api/generated');

const config: NextConfig = {
  output: 'standalone',
  turbopack: { resolveAlias: { '@/shared/api/generated': memberContract } },
  webpack(configuration) {
    configuration.resolve.alias['@/shared/api/generated'] = memberContract;
    return configuration;
  },
};
export default config;
