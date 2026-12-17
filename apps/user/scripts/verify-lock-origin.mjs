// No network access. Called on the actual resolver output before npm ci.
import assert from 'node:assert/strict';

export function verifyLockOrigins(lock) {
  assert.ok(lock.packages && lock.lockfileVersion >= 3, 'npm lock v3 required');
  let count = 0;
  for (const [name, pkg] of Object.entries(lock.packages)) {
    if (!name) continue;
    assert.ok(!pkg.link, `Link dependency not allowed: ${name}`);
    // Bundled dependencies have no independently downloaded tarball.
    if (pkg.inBundle && !pkg.resolved) continue;
    assert.ok(typeof pkg.resolved === 'string', `Missing resolved URL: ${name}`);
    const url = new URL(pkg.resolved);
    assert.ok(
      url.protocol === 'https:' &&
        url.hostname === 'registry.npmjs.org' &&
        !url.port &&
        !url.username &&
        !url.password &&
        !url.hash &&
        !url.search &&
        url.pathname.endsWith('.tgz'),
      `Unapproved tarball source: ${name}`,
    );
    assert.ok(
      typeof pkg.integrity === 'string' &&
        /^sha(?:256|384|512)-[A-Za-z0-9+/]+={0,2}(?: sha(?:256|384|512)-[A-Za-z0-9+/]+={0,2})*$/.test(
          pkg.integrity,
        ),
      `Missing strong SRI: ${name}`,
    );
    count++;
  }
  assert.ok(count > 0, 'No downloadable packages');
  return count;
}
