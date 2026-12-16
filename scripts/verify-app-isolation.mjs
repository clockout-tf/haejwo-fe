import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourceExtensions = new Set(['.css', '.js', '.jsx', '.mjs', '.ts', '.tsx']);
const importPattern = /\b(?:from\s*|import\s*(?:\(\s*)?)['"]([^'"]+)['"]/g;
const cssImportPattern = /@import\s+['"]([^'"]+)['"]/g;
const operatorOnlyMarkers = [
  '/api/v1/ops/teams',
  'listOpsTeams',
  'OpsUserLookupResult',
  'OpsUsage',
  'OpsTeam',
];

function isWithin(directory, candidate) {
  const pathFromDirectory = relative(directory, candidate);
  return (
    pathFromDirectory === '' ||
    (!pathFromDirectory.startsWith(`..${sep}`) && pathFromDirectory !== '..')
  );
}

function listFiles(directory) {
  if (!statSync(directory).isDirectory()) return [];
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (
      ['.git', '.next', 'coverage', 'node_modules', 'out', 'playwright-report', 'test-results'].includes(
        entry.name,
      )
    )
      continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...listFiles(path));
    else files.push(path);
  }
  return files;
}

function verifyLocalImports(appRoot) {
  for (const file of listFiles(appRoot).filter((path) => sourceExtensions.has(extname(path)))) {
    const source = readFileSync(file, 'utf8');
    for (const pattern of [importPattern, cssImportPattern]) {
      pattern.lastIndex = 0;
      for (const match of source.matchAll(pattern)) {
        const specifier = match[1];
        if (!specifier.startsWith('.')) continue;
        const target = resolve(dirname(file), specifier);
        assert.ok(
          isWithin(appRoot, target),
          `${relative(repositoryRoot, file)} imports outside its app: ${specifier}`,
        );
      }
    }
  }
}

function verifyAppPackage(appName) {
  const appRoot = join(repositoryRoot, 'apps', appName);
  const manifest = JSON.parse(readFileSync(join(appRoot, 'package.json'), 'utf8'));
  const lock = JSON.parse(readFileSync(join(appRoot, 'package-lock.json'), 'utf8'));
  assert.equal(manifest.name, `haejwo-${appName}`);
  assert.equal(lock.name, manifest.name);
  assert.equal(lock.packages['']?.name, manifest.name);
  assert.deepEqual(lock.packages['']?.dependencies, manifest.dependencies);
  assert.deepEqual(lock.packages['']?.devDependencies, manifest.devDependencies);
  assert.ok(!Object.values(lock.packages).some((dependency) => dependency.link));
  assert.ok(!Object.values(manifest.dependencies || {}).some((version) => version.startsWith('file:')));
  assert.ok(
    !Object.values(manifest.devDependencies || {}).some((version) => version.startsWith('file:')),
  );
  assert.ok(statSync(join(appRoot, 'app')).isDirectory());
  assert.ok(statSync(join(appRoot, 'src', 'features')).isDirectory());
  assert.ok(statSync(join(appRoot, 'src', 'shared')).isDirectory());
  assert.ok(statSync(join(appRoot, 'Dockerfile')).isFile());
  verifyLocalImports(appRoot);
  return appRoot;
}

function verifySourceBoundary(userRoot, operatorRoot) {
  assert.ok(
    !statSync(join(userRoot, 'src', 'features', 'service-ops'), { throwIfNoEntry: false }),
  );
  assert.ok(
    !statSync(join(userRoot, 'src', 'shared', 'api', 'operator-generated'), {
      throwIfNoEntry: false,
    }),
  );

  const memberContract = readFileSync(join(userRoot, 'src/shared/api/generated/contract.ts'), 'utf8');
  for (const marker of ['/api/v1/ops/teams', 'listOpsTeams', 'OpsUserLookupResult', 'OpsTeam']) {
    assert.ok(!memberContract.includes(marker), `User contract includes operator API data: ${marker}`);
  }

  const operatorContract = readFileSync(
    join(operatorRoot, 'src/shared/api/generated/contract.ts'),
    'utf8',
  );
  assert.ok(operatorContract.includes('listOpsTeams'));
}

function verifyComposeContexts() {
  const developmentCompose = readFileSync(join(repositoryRoot, 'compose.yaml'), 'utf8');
  const productionCompose = readFileSync(join(repositoryRoot, 'compose.production.yaml'), 'utf8');
  for (const source of [developmentCompose, productionCompose]) {
    assert.ok(source.includes('context: ./apps/user'));
    assert.ok(source.includes('context: ./apps/operator'));
  }
}

function verifyUserBuild(appRoot) {
  for (const directory of [join(appRoot, '.next'), join(appRoot, 'out'), join(appRoot, 'public')]) {
    if (!statSync(directory, { throwIfNoEntry: false })) continue;
    for (const file of listFiles(directory)) {
      if (!['.css', '.html', '.js', '.json', '.map', '.svg', '.txt'].includes(extname(file)))
        continue;
      const content = readFileSync(file, 'utf8');
      if (content.includes('\u0000')) continue;
      for (const marker of operatorOnlyMarkers) {
        assert.ok(
          !content.includes(marker),
          `User build contains operator-only code or contract data (${marker}): ${relative(appRoot, file)}`,
        );
      }
    }
  }
}

for (const path of ['app', 'src', 'operator', 'package.json', 'package-lock.json', 'Dockerfile']) {
  assert.ok(
    !statSync(join(repositoryRoot, path), { throwIfNoEntry: false }),
    `Move root app file: ${path}`,
  );
}

const userRoot = verifyAppPackage('user');
const operatorRoot = verifyAppPackage('operator');
verifySourceBoundary(userRoot, operatorRoot);
verifyComposeContexts();

const userBuildIndex = process.argv.indexOf('--user-build');
if (userBuildIndex !== -1) {
  const buildRoot = process.argv[userBuildIndex + 1];
  assert.ok(buildRoot && isAbsolute(buildRoot), '--user-build must use an absolute app path');
  verifyUserBuild(buildRoot);
}

console.log('PASS: user and operator source, contracts, installs, and build contexts are isolated');
