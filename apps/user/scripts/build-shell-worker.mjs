import { createHash } from 'node:crypto';
import { copyFile, readFile, writeFile } from 'node:fs/promises';

// Only static, build-verified documents are eligible. Exclude login callbacks and API routes.
const routes = [
  '/',
  '/admin',
  '/mypage',
  '/review',
  '/support',
  '/guide',
  '/theme',
  '/privacy',
  '/terms',
];
const documents = {};
for (const route of routes) {
  const bytes = await readFile(`out${route === '/' ? '' : route}/index.html`);
  documents[route] = `sha256-${createHash('sha256').update(bytes).digest('base64')}`;
}
const worker = await readFile(new URL('./shell-worker.js', import.meta.url), 'utf8');
await writeFile(
  'out/workspace-shell.js',
  `const documents = ${JSON.stringify(documents)};\n${worker}`,
);

// Static hosts don't rewrite Next client navigation requests such as /review.txt.
for (const route of routes.slice(1)) {
  await copyFile(`out${route}/index.txt`, `out${route}.txt`);
}
