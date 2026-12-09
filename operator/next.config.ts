import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

const operatorDirectory = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(operatorDirectory, '..');
const operatorContract = path.join(repositoryRoot, 'src/shared/api/operator-generated');

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: repositoryRoot,
  turbopack: {
    root: repositoryRoot,
    resolveAlias: { '@/shared/api/generated': operatorContract },
  },
  webpack(configuration) {
    configuration.resolve.alias['@/shared/api/generated'] = operatorContract;
    return configuration;
  },
};

export default nextConfig;
