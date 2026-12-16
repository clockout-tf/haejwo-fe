// Direct pins and lock structure only; npm ci performs the real dependency check.

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyLockOrigins } from './verify-lock-origin.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const direct = { ...manifest.dependencies, ...manifest.devDependencies };
assert.equal(Object.keys(direct).length, 18);
assert.equal(manifest.engines.node, '26.13.1');
assert.equal(manifest.engines.npm, '12.2.3');
assert.equal(manifest.packageManager, 'npm@12.2.3');
assert.equal(readFileSync(join(root, '.node-version'), 'utf8').trim(), '26.13.1');
for (const [name, version] of Object.entries(direct)) {
  assert.match(version, /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/, `Not an exact pin: ${name}`);
}
const docs = join(root, 'docs');
const stackNames = existsSync(docs)
  ? readdirSync(docs).filter((name) => name.normalize('NFC') === '해줘_기술스택_v1.9.md')
  : [];
assert.ok(
  !existsSync(docs) || stackNames.length === 1,
  'Missing or ambiguous technical stack filename',
);
if (stackNames.length === 1) {
  const stackPath = join(docs, stackNames[0]);
  const stack = readFileSync(stackPath, 'utf8');
  const selected = Object.fromEntries(
    [...stack.matchAll(/\| `([^`]+)` \| \*\*([^*]+)\*\* \| F\d+\b/g)].map((m) => [m[1], m[2]]),
  );
  for (const [name, version] of Object.entries(direct)) {
    assert.equal(selected[name], version, `Selected stack version mismatch: ${name}`);
  }
  console.log('PASS: all 18 operator npm packages match the technical stack');
} else {
  console.log('PASS: 18 exact operator direct pins (design file not in Docker context)');
}
const lockPath = join(root, 'package-lock.json');
if (process.argv.includes('--locked')) {
  assert.ok(existsSync(lockPath), 'package-lock.json absent; run actual npm resolver');
  const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
  assert.ok(lock.lockfileVersion >= 3 && lock.packages, 'Resolved npm lock format required');
  assert.equal(lock.packages['']?.name, manifest.name);
  assert.equal(lock.packages['']?.version, manifest.version);
  assert.deepEqual(lock.packages['']?.dependencies, manifest.dependencies);
  assert.deepEqual(lock.packages['']?.devDependencies, manifest.devDependencies);
  for (const [name, version] of Object.entries(direct)) {
    assert.equal(lock.packages[`node_modules/${name}`]?.version, version, `Direct package ${name}`);
  }
  assert.ok(
    Object.keys(lock.packages).length > Object.keys(direct).length + 1,
    'No resolved transitive packages',
  );
  console.log(
    `PASS: ${verifyLockOrigins(lock)} tarball sources and integrity fields; npm ci still required`,
  );
} else if (!existsSync(lockPath)) {
  console.log('NOT LOCKED: package-lock.json not available');
}
