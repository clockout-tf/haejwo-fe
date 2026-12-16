import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';

const sourceExtensions = new Set(['.css', '.js', '.jsx', '.mjs', '.ts', '.tsx']);
const importPattern = /\b(?:from\s*|import\s*(?:\(\s*)?)['"]([^'"]+)['"]/g;
const cssImportPattern = /@import\s+['"]([^'"]+)['"]/g;
const excludedDirectories = new Set([
  '.git',
  '.next',
  'coverage',
  'node_modules',
  'out',
  'playwright-report',
  'test-results',
]);

function isWithin(directory, candidate) {
  const pathFromDirectory = relative(directory, candidate);
  return (
    pathFromDirectory === '' ||
    (!pathFromDirectory.startsWith(`..${sep}`) && pathFromDirectory !== '..')
  );
}

function listSourceFiles(directory) {
  if (!statSync(directory).isDirectory()) return [];
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (excludedDirectories.has(entry.name)) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...listSourceFiles(path));
    else if (sourceExtensions.has(extname(path))) files.push(path);
  }
  return files;
}

function readAliases(appRoot) {
  const tsconfig = JSON.parse(readFileSync(join(appRoot, 'tsconfig.json'), 'utf8'));
  const compilerOptions = tsconfig.compilerOptions ?? {};
  const baseUrl = resolve(appRoot, compilerOptions.baseUrl ?? '.');
  return Object.entries(compilerOptions.paths ?? {})
    .map(([pattern, targets]) => ({ pattern, targets, baseUrl, wildcardIndex: pattern.indexOf('*') }))
    .sort((left, right) => right.pattern.length - left.pattern.length);
}

function matchAlias(specifier, alias) {
  if (alias.wildcardIndex === -1) return specifier === alias.pattern ? '' : null;
  const prefix = alias.pattern.slice(0, alias.wildcardIndex);
  const suffix = alias.pattern.slice(alias.wildcardIndex + 1);
  if (!specifier.startsWith(prefix) || !specifier.endsWith(suffix)) return null;
  return specifier.slice(prefix.length, specifier.length - suffix.length || undefined);
}

export function verifyLocalImports(appRoot) {
  const aliases = readAliases(appRoot);
  for (const file of listSourceFiles(appRoot)) {
    const source = readFileSync(file, 'utf8');
    for (const pattern of [importPattern, cssImportPattern]) {
      pattern.lastIndex = 0;
      for (const match of source.matchAll(pattern)) {
        const specifier = match[1];
        if (specifier.startsWith('.')) {
          const target = resolve(dirname(file), specifier);
          assert.ok(
            isWithin(appRoot, target),
            `${relative(appRoot, file)} imports outside its app: ${specifier}`,
          );
          continue;
        }

        const alias = aliases.find((candidate) => matchAlias(specifier, candidate) !== null);
        if (!alias) continue;
        const wildcard = matchAlias(specifier, alias);
        for (const targetPattern of alias.targets) {
          const target = resolve(alias.baseUrl, targetPattern.replace('*', wildcard));
          assert.ok(
            isWithin(appRoot, target),
            `${relative(appRoot, file)} alias import resolves outside its app: ${specifier} -> ${targetPattern}`,
          );
        }
      }
    }
  }
}
