// Enforces strict feature isolation across src/:
// 1. No file in src/features/<A>/ may import from src/features/<B>/ (JS or CSS).
// 2. No file in src/core/ may import JS from src/features/ (CSS entrypoint may @import feature CSS).
// 3. Retired legacy monolith directories (source/, scripts/transforms/) must not exist.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const FEATURES_DIR = path.join(SRC, 'features');
const CORE_DIR = path.join(SRC, 'core');

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function extractImports(content, ext) {
  const specs = [];
  if (ext === '.js' || ext === '.mjs' || ext === '.cjs') {
    const re = /(?:^|\n)\s*(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g;
    let m;
    while ((m = re.exec(content))) specs.push(m[1]);
    const req = /\brequire\(\s*['"]([^'"]+)['"]\s*\)/g;
    while ((m = req.exec(content))) specs.push(m[1]);
  } else if (ext === '.css') {
    const re = /@import\s+['"]([^'"]+)['"]/g;
    let m;
    while ((m = re.exec(content))) specs.push(m[1]);
  }
  return specs;
}

const violations = [];

if (fs.existsSync(FEATURES_DIR)) {
  const featureNames = fs.readdirSync(FEATURES_DIR, {withFileTypes: true})
    .filter(d => d.isDirectory())
    .map(d => d.name);

  for (const feature of featureNames) {
    const featureRoot = path.join(FEATURES_DIR, feature);
    for (const file of walk(featureRoot)) {
      const ext = path.extname(file);
      if (!['.js', '.mjs', '.cjs', '.css'].includes(ext)) continue;
      // Co-located tests may reference shared test helpers, not other features' source internals.
      const content = fs.readFileSync(file, 'utf8');
      for (const spec of extractImports(content, ext)) {
        if (!spec.startsWith('.')) continue;
        const resolved = path.resolve(path.dirname(file), spec);
        const relToFeatures = path.relative(FEATURES_DIR, resolved);
        if (!relToFeatures.startsWith('..') && !path.isAbsolute(relToFeatures)) {
          const targetFeature = relToFeatures.split(path.sep)[0];
          if (targetFeature && targetFeature !== feature) {
            violations.push(`${path.relative(ROOT, file)} imports from another feature "${targetFeature}" (${spec})`);
          }
        }
      }
    }
  }
}

if (fs.existsSync(CORE_DIR)) {
  for (const file of walk(CORE_DIR)) {
    const ext = path.extname(file);
    if (!['.js', '.mjs'].includes(ext)) continue;
    const content = fs.readFileSync(file, 'utf8');
    for (const spec of extractImports(content, ext)) {
      if (!spec.startsWith('.')) continue;
      const resolved = path.resolve(path.dirname(file), spec);
      const relToFeatures = path.relative(FEATURES_DIR, resolved);
      if (!relToFeatures.startsWith('..') && !path.isAbsolute(relToFeatures)) {
        violations.push(`${path.relative(ROOT, file)} (core) imports from feature "${relToFeatures}" (${spec})`);
      }
    }
  }
}

if (process.argv.includes('--strict-cleanup')) {
  assert.equal(fs.existsSync(path.join(ROOT, 'source')), false, 'Legacy source/ directory should be removed');
  assert.equal(fs.existsSync(path.join(ROOT, 'scripts', 'transforms')), false, 'Legacy scripts/transforms/ directory should be removed');
}

assert.deepEqual(violations, [], `Architecture boundary violations:\n  - ${violations.join('\n  - ')}`);
console.log('PASS: zero cross-feature imports and clean core/feature boundaries.');
