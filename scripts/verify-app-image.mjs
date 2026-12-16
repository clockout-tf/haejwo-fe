import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { containsApiPath, containsOperationId } from './app-image-boundary.mjs';
import {
  assertMemberContractExcludesOperatorApis,
  isOperatorApiPath,
} from './app-contract-boundary.mjs';

const appName = process.argv[2];
assert.ok(['user', 'operator'].includes(appName), 'Pass user or operator as the image surface');
const otherAppName = appName === 'user' ? 'operator' : 'user';
const runtimeRoot = '/app';
const sourceRoot = `/tmp/${appName}-src`;
const otherSourceRoot = `/tmp/${otherAppName}-src`;

function listFiles(directory, skipNodeModules = true) {
  if (!existsSync(directory) || !statSync(directory).isDirectory()) return [];
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (skipNodeModules && entry.name === 'node_modules') continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...listFiles(path, skipNodeModules));
    else files.push(path);
  }
  return files;
}

function readContract(app) {
  const source = readFileSync(`/tmp/${app}-contract.ts`, 'utf8');
  const start = source.indexOf('= {');
  const end = source.lastIndexOf('};');
  assert.ok(start >= 0 && end > start, `Cannot parse ${app} generated API contract`);
  return JSON.parse(source.slice(start + 2, end + 1));
}

function containsMarker(content, marker) {
  if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(marker)) {
    const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`).test(content);
  }
  return content.includes(marker);
}

const currentContract = readContract(appName);
const otherContract = readContract(otherAppName);
if (appName === 'user') assertMemberContractExcludesOperatorApis(currentContract);
const currentSource = listFiles(sourceRoot, false)
  .filter((path) => ['.css', '.js', '.jsx', '.mjs', '.ts', '.tsx'].includes(extname(path)))
  .map((path) => readFileSync(path, 'utf8'))
  .join('\n');
const forbiddenMarkers = new Set();
const forbiddenOperationIds = new Set();
const forbiddenApiPaths = new Set();
function addApiBoundaryMarkers(operationId, operation) {
  forbiddenOperationIds.add(operationId);
  forbiddenApiPaths.add(operation.path);
  forbiddenApiPaths.add(`/api/v1${operation.path}`);
}
if (appName === 'user') {
  for (const [operationId, operation] of Object.entries(otherContract.operations)) {
    if (isOperatorApiPath(operation.path)) addApiBoundaryMarkers(operationId, operation);
  }
}
for (const operationId of Object.keys(otherContract.operations)) {
  if (currentContract.operations[operationId]) continue;
  addApiBoundaryMarkers(operationId, otherContract.operations[operationId]);
}
if (appName === 'user') {
  for (const schemaName of Object.keys(otherContract.schemas)) {
    if (currentContract.schemas[schemaName] || new RegExp(`\\b${schemaName}\\b`).test(currentSource))
      continue;
    forbiddenMarkers.add(schemaName);
  }
}

const otherSourceFiles = listFiles(otherSourceRoot, false);
const currentRelativeFiles = new Set(
  listFiles(sourceRoot, false).map((path) => relative(sourceRoot, path)),
);
const uniqueSourcePaths = otherSourceFiles
  .map((path) => relative(otherSourceRoot, path).split(sep).join('/'))
  .filter((path) => !currentRelativeFiles.has(path));
for (const sourcePath of uniqueSourcePaths) {
  if (sourcePath.includes('/')) {
    forbiddenMarkers.add(sourcePath);
    const segments = sourcePath.split('/');
    for (let length = 2; length < segments.length; length += 1) {
      const directoryMarker = `${segments.slice(0, length).join('/')}/`;
      if (![...currentRelativeFiles].some((path) => path.startsWith(directoryMarker))) {
        forbiddenMarkers.add(directoryMarker);
        break;
      }
    }
  }
}

assert.ok(!existsSync(join(runtimeRoot, 'src')), 'Runtime image contains raw application sources');
assert.ok(!existsSync(join(runtimeRoot, otherAppName)), `Runtime image contains ${otherAppName} sources`);

const runtimeFiles = listFiles(runtimeRoot).filter((path) =>
  ['.css', '.html', '.js', '.json', '.map', '.svg', '.txt'].includes(extname(path)),
);
for (const path of runtimeFiles) {
  const content = readFileSync(path, 'utf8');
  if (content.includes('\u0000')) continue;
  for (const operationId of forbiddenOperationIds) {
    assert.ok(
      !containsOperationId(content, operationId),
      `${appName} runtime image contains ${otherAppName}-only operationId ${operationId}: ${relative(runtimeRoot, path)}`,
    );
  }
  for (const apiPath of forbiddenApiPaths) {
    assert.ok(
      !containsApiPath(content, apiPath),
      `${appName} runtime image contains ${otherAppName}-only API path ${apiPath}: ${relative(runtimeRoot, path)}`,
    );
  }
  for (const marker of forbiddenMarkers) {
    assert.ok(
      !containsMarker(content, marker),
      `${appName} runtime image contains ${otherAppName}-only API or source marker ${marker}: ${relative(runtimeRoot, path)}`,
    );
  }
}

console.log(`PASS: ${appName} runtime image excludes ${otherAppName}-only sources and API contract`);
