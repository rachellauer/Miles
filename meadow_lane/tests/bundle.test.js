import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBundle, stripModuleSyntax, MODULES } from '../build.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// The browser runs bundle.js, not src/. If someone edits a module and forgets
// ./build.sh, every other test would still pass while the actual game ran stale
// code — so this is the guard that catches it.
test('bundle.js is up to date with src/ and game.js', () => {
  const onDisk = readFileSync(join(ROOT, 'bundle.js'), 'utf8');
  assert.equal(onDisk, buildBundle(), 'bundle.js is stale — run ./build.sh');
});

test('the bundle has no ES module syntax left in it', () => {
  const bundle = readFileSync(join(ROOT, 'bundle.js'), 'utf8');
  // Anything left would throw the moment the browser parsed it as a classic script.
  assert.equal(/^\s*import\s+[\w*{]/m.test(bundle), false, 'an import survived');
  assert.equal(/^\s*export\s/m.test(bundle), false, 'an export survived');
});

test('every module is included in the bundle', () => {
  const bundle = readFileSync(join(ROOT, 'bundle.js'), 'utf8');
  for (const rel of MODULES) {
    assert.ok(bundle.includes(`// ${rel}`), `${rel} is missing from the bundle`);
  }
});

test('index.html loads the bundle, not an ES module', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('src="bundle.js"'), 'the page should load bundle.js');
  assert.ok(html.includes('lib/three.min.js'), 'and the classic three.js build');
  assert.equal(
    html.includes('type="module"'),
    false,
    'a module script tag would silently fail on file://'
  );
});

test('stripModuleSyntax keeps aliased imports working', () => {
  const out = stripModuleSyntax(
    `import { count as pocketCount, entries } from './inventory.js';\nconst n = pocketCount(x);`
  );
  assert.ok(out.includes('const pocketCount = count;'), 'alias should be re-declared');
  assert.equal(/^\s*import\s/m.test(out), false);
});

// Regression: `import * as FROG from './frogger.js'` bundled to a file that
// referenced an undefined `FROG`. Every test still passed, because tests import
// the real ES modules — only the browser broke. The build now refuses it.
test('stripModuleSyntax rejects namespace imports it cannot flatten', () => {
  assert.throws(
    () => stripModuleSyntax(`import * as Thing from './thing.js';\nThing.doIt();`),
    /cannot be bundled/,
    'a namespace import should fail the build, not produce broken output'
  );
});

test('THREE is exempt, since it is a runtime global', () => {
  const out = stripModuleSyntax(`import * as THREE from './vendor/three.module.js';\nnew THREE.Group();`);
  assert.equal(/^\s*import\s/m.test(out), false);
  assert.ok(out.includes('new THREE.Group()'));
});

test('stripModuleSyntax handles multi-line imports and declaration exports', () => {
  const out = stripModuleSyntax(
    `import {\n  a,\n  b,\n} from './x.js';\nexport function f() {}\nexport const K = 1;\nexport class C {}\nexport { K };`
  );
  assert.equal(/^\s*import\s/m.test(out), false, 'multi-line import removed');
  assert.ok(out.includes('function f() {}'));
  assert.ok(out.includes('const K = 1;'));
  assert.ok(out.includes('class C {}'));
  assert.equal(/^\s*export\s/m.test(out), false);
});
