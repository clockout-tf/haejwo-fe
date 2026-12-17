import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { verifyLocalImports } from './app-import-boundary.mjs';

function createApps() {
  const root = mkdtempSync(join(tmpdir(), 'haejwo-import-boundary-'));
  const userRoot = join(root, 'apps', 'user');
  const operatorRoot = join(root, 'apps', 'operator');
  for (const appRoot of [userRoot, operatorRoot]) {
    mkdirSync(join(appRoot, 'src'), { recursive: true });
    writeFileSync(
      join(appRoot, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: { paths: { '@/*': ['./src/*'] } } }),
    );
  }
  return { root, userRoot, operatorRoot };
}

function assertImportRejected(appRoot, specifier) {
  writeFileSync(join(appRoot, 'src', 'page.ts'), `import { secret } from '${specifier}';\n`);
  assert.throws(() => verifyLocalImports(appRoot), /outside its app/);
}

test('회원 앱의 상대 경로 운영자 참조를 거부한다', (context) => {
  const apps = createApps();
  context.after(() => rmSync(apps.root, { recursive: true, force: true }));
  assertImportRejected(apps.userRoot, '../../operator/src/private');
});

test('운영자 앱의 상대 경로 회원 참조를 거부한다', (context) => {
  const apps = createApps();
  context.after(() => rmSync(apps.root, { recursive: true, force: true }));
  assertImportRejected(apps.operatorRoot, '../../user/src/private');
});

test('회원 앱의 TypeScript 별칭 운영자 참조를 거부한다', (context) => {
  const apps = createApps();
  context.after(() => rmSync(apps.root, { recursive: true, force: true }));
  writeFileSync(
    join(apps.userRoot, 'tsconfig.json'),
    JSON.stringify({ compilerOptions: { paths: { '@operator/*': ['../operator/src/*'] } } }),
  );
  assertImportRejected(apps.userRoot, '@operator/private');
});

test('운영자 앱의 TypeScript 별칭 회원 참조를 거부한다', (context) => {
  const apps = createApps();
  context.after(() => rmSync(apps.root, { recursive: true, force: true }));
  writeFileSync(
    join(apps.operatorRoot, 'tsconfig.json'),
    JSON.stringify({ compilerOptions: { paths: { '@user/*': ['../user/src/*'] } } }),
  );
  assertImportRejected(apps.operatorRoot, '@user/private');
});

test('앱 내부 상대 경로와 별칭 참조는 허용한다', (context) => {
  const apps = createApps();
  context.after(() => rmSync(apps.root, { recursive: true, force: true }));
  writeFileSync(
    join(apps.userRoot, 'src', 'page.ts'),
    "import { relative } from './local'; import { alias } from '@/local';\n",
  );
  assert.doesNotThrow(() => verifyLocalImports(apps.userRoot));
});
