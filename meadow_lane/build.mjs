// Bundles src/*.js + game.js into a single classic script (bundle.js).
//
// Why this exists: browsers block ES `import` on file:// origins for security,
// so a page using <script type="module"> silently does nothing when you just
// double-click the HTML. Concatenating the modules into one classic script with
// no imports left in it makes the game work straight off disk, with no server.
//
// src/ stays real ES modules — that's what the test suite imports — so this is
// purely an output format. tests/bundle.test.js fails if bundle.js is stale.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));

// Dependency order. Nothing here runs at import time except plain data literals,
// so this only has to be a valid topological order, not a precise one.
export const MODULES = [
  'src/config.js',
  'src/rng.js',
  'src/anim.js',
  'src/catalog.js',
  'src/physics.js',
  'src/clock.js',
  'src/economy.js',
  'src/inventory.js',
  'src/recipes.js',
  'src/arcade.js',
  'src/frogger.js',
  'src/snake.js',
  'src/breakout.js',
  'src/museum.js',
  'src/house.js',
  'src/shop.js',
  'src/world.js',
  'src/materials.js', // needs world.js for isWater
  'src/player.js',
  'src/critters.js',
  'src/villagers.js',
  'src/dialogue.js',
  'src/save.js',
  'src/gameState.js',
  'game.js',
];

// Pull the alias pairs out of an import statement so `count as pocketCount`
// keeps working once the import itself is gone.
function aliasDeclarations(statement) {
  const braces = statement.match(/\{([\s\S]*?)\}/);
  if (!braces) return [];
  const out = [];
  for (const part of braces[1].split(',')) {
    const m = part.trim().match(/^(\w+)\s+as\s+(\w+)$/);
    if (m) out.push(`const ${m[2]} = ${m[1]};`);
  }
  return out;
}

export function stripModuleSyntax(source) {
  const aliases = [];

  let out = source.replace(/^import\s[\s\S]*?;[ \t]*$/gm, (statement) => {
    // A namespace import would leave the bundle referencing an object that no
    // longer exists, and the tests — which run on the real ES modules — would
    // never notice. THREE is the one exception: it's a global at runtime.
    const namespaced = statement.match(/^import\s+\*\s+as\s+(\w+)/);
    if (namespaced && namespaced[1] !== 'THREE') {
      throw new Error(
        `build: "import * as ${namespaced[1]}" cannot be bundled — the namespace object ` +
        `does not survive flattening. Use named imports instead.`
      );
    }
    aliases.push(...aliasDeclarations(statement));
    return '';
  });

  // Drop bare re-export statements like `export { CONFIG };`
  out = out.replace(/^export\s*\{[^}]*\};?[ \t]*$/gm, '');
  // `export function foo` -> `function foo`, and the same for const/let/class.
  out = out.replace(/^export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, '');

  return aliases.length ? `${aliases.join('\n')}\n${out}` : out;
}

export function buildBundle() {
  const parts = MODULES.map((rel) => {
    const source = readFileSync(join(ROOT, rel), 'utf8');
    return `// ${'='.repeat(68)}\n// ${rel}\n// ${'='.repeat(68)}\n${stripModuleSyntax(source)}`;
  });

  return `// GENERATED FILE — do not edit. Run ./build.sh after changing src/ or game.js.
// Bundled from the ES modules in src/ so the game runs from file:// with no
// server: browsers refuse to fetch ES imports over file://, which would leave
// the page dead on arrival. THREE comes from lib/three.min.js (classic build).
(function () {
'use strict';
${parts.join('\n\n')}
})();
`;
}

// Running this file directly writes the bundle.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(join(ROOT, 'bundle.js'), buildBundle());
  console.log('wrote bundle.js');
}
