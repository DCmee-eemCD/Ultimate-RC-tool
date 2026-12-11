// Deterministic zero-dependency local ESM-to-IIFE bundler for src/ entries.
// Wraps each module in an isolated closure (`const __mN = (() => { ... })()`)
// so features never collide on top-level identifiers.
import fs from 'node:fs/promises';
import path from 'node:path';

function parseSpecifiers(raw) {
  return raw
    .split(',')
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => {
      const m = /^(\w+)(?:\s+as\s+(\w+))?$/.exec(part);
      if (!m) throw new Error(`Unsupported import/export specifier: ${part}`);
      return {imported: m[1], local: m[2] || m[1]};
    });
}

function stripCommentsForAnalysis(code) {
  return code;
}

/**
 * Transforms a single ESM module file into a closure body returning its exports.
 * Supports:
 *   import { a, b as c } from './rel.js';
 *   import './rel.js';
 *   export function foo(...) { ... }
 *   export async function foo(...) { ... }
 *   export const foo = ...;
 *   export let foo = ...;
 *   export { a, b as c };
 */
function transformModule(code, filePath, resolveDep) {
  const deps = [];
  const exported = new Map(); // exportedName -> localName
  let out = '';
  let i = 0;
  const lines = code.split(/\r?\n/);

  // Process multi-line import/export statements cleanly line-by-line while preserving template literals.
  // Because our own src/ modules keep top-level import/export declarations at column 0,
  // matching anchored top-level statements is completely deterministic and safe.
  const bodyLines = [];
  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];

    // 1. Named import: import { ... } from '...';
    let m = /^import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]\s*;?\s*$/.exec(line);
    if (m) {
      const specs = parseSpecifiers(m[1]);
      const depId = resolveDep(filePath, m[2]);
      deps.push(depId);
      const destruct = specs
        .map(s => (s.imported === s.local ? s.local : `${s.imported}: ${s.local}`))
        .join(', ');
      bodyLines.push(`const { ${destruct} } = __m${depId};`);
      continue;
    }

    // Multi-line named import: import { ... \n ... } from '...';
    if (/^import\s*\{/.test(line) && !/\}\s*from\s*['"]/.test(line)) {
      let combined = line;
      while (idx + 1 < lines.length && !/\}\s*from\s*['"]/.test(combined)) {
        idx++;
        combined += ' ' + lines[idx].trim();
      }
      const mm = /^import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]\s*;?\s*$/.exec(combined);
      if (!mm) throw new Error(`Malformed multiline import in ${filePath}: ${combined}`);
      const specs = parseSpecifiers(mm[1]);
      const depId = resolveDep(filePath, mm[2]);
      deps.push(depId);
      const destruct = specs
        .map(s => (s.imported === s.local ? s.local : `${s.imported}: ${s.local}`))
        .join(', ');
      bodyLines.push(`const { ${destruct} } = __m${depId};`);
      continue;
    }

    // 2. Side-effect import: import './foo.js';
    m = /^import\s+['"]([^'"]+)['"]\s*;?\s*$/.exec(line);
    if (m) {
      const depId = resolveDep(filePath, m[1]);
      deps.push(depId);
      continue;
    }

    // 3. Re-export: export { a, b as c } from './foo.js';
    m = /^export\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]\s*;?\s*$/.exec(line);
    if (m) {
      const specs = parseSpecifiers(m[1]);
      const depId = resolveDep(filePath, m[2]);
      deps.push(depId);
      for (const s of specs) {
        const tmp = `__re_${depId}_${s.imported}`;
        bodyLines.push(`const ${tmp} = __m${depId}.${s.imported};`);
        exported.set(s.local, tmp);
      }
      continue;
    }

    // 4. Local export list: export { a, b as c };
    m = /^export\s*\{([^}]*)\}\s*;?\s*$/.exec(line);
    if (m) {
      const specs = parseSpecifiers(m[1]);
      for (const s of specs) exported.set(s.local, s.imported);
      continue;
    }

    // 5. export async function name / export function name
    m = /^export\s+(async\s+)?function\s+(\w+)(.*)$/.exec(line);
    if (m) {
      exported.set(m[2], m[2]);
      bodyLines.push(`${m[1] || ''}function ${m[2]}${m[3]}`);
      continue;
    }

    // 6. export const/let/var name = ...
    m = /^export\s+(const|let|var)\s+(\w+)(.*)$/.exec(line);
    if (m) {
      exported.set(m[2], m[2]);
      bodyLines.push(`${m[1]} ${m[2]}${m[3]}`);
      continue;
    }

    bodyLines.push(line);
  }

  const returnEntries = [...exported.entries()]
    .map(([exp, loc]) => (exp === loc ? exp : `${exp}: ${loc}`))
    .join(', ');

  return {
    deps,
    body: bodyLines.join('\n'),
    returnEntries,
  };
}

/**
 * Bundle an entry ES module file into a single self-contained IIFE script.
 * @param {string} entryPath Absolute path to the entry .js file
 * @param {object} [options]
 * @param {Record<string, string>} [options.define] Exact token replacements (raw JS expressions)
 * @param {string} [options.banner] Optional header comment
 * @param {string} [options.footer] Optional trailer inside IIFE
 * @param {boolean} [options.wrapIife=true] Wrap output in `(() => { 'use strict'; ... })();`
 */
export async function bundleEsm(entryPath, options = {}) {
  const {define = {}, banner = '', footer = '', wrapIife = true} = options;
  const absEntry = path.resolve(entryPath);

  const idByPath = new Map();
  const modules = []; // ordered topologically
  const visiting = new Set();
  const visited = new Set();

  const getId = p => {
    if (!idByPath.has(p)) idByPath.set(p, idByPath.size);
    return idByPath.get(p);
  };

  async function visit(filePath) {
    const abs = path.resolve(filePath);
    if (visited.has(abs)) return getId(abs);
    if (visiting.has(abs)) throw new Error(`Circular dependency detected involving ${abs}`);
    visiting.add(abs);

    const id = getId(abs);
    let raw = await fs.readFile(abs, 'utf8');
    for (const [token, value] of Object.entries(define)) {
      if (raw.includes(token)) raw = raw.split(token).join(value);
    }

    const pendingDeps = [];
    const transformed = transformModule(raw, abs, (fromFile, spec) => {
      if (!spec.startsWith('.')) {
        throw new Error(`External/bare import "${spec}" is not allowed in browser bundle (${fromFile})`);
      }
      const resolved = path.resolve(path.dirname(fromFile), spec);
      pendingDeps.push(resolved);
      return getId(resolved);
    });

    for (const depPath of pendingDeps) {
      await visit(depPath);
    }

    visiting.delete(abs);
    visited.add(abs);
    modules.push({id, abs, ...transformed});
    return id;
  }

  await visit(absEntry);

  const chunks = [];
  if (banner) chunks.push(banner);
  if (wrapIife) chunks.push("(() => {\n'use strict';");

  for (const mod of modules) {
    const rel = path.relative(process.cwd(), mod.abs).replace(/\\/g, '/');
    const isEntry = mod.abs === absEntry;
    if (isEntry && !mod.returnEntries) {
      chunks.push(`// --- ${rel} ---\n${mod.body}`);
    } else {
      chunks.push(
        `// --- ${rel} ---\nconst __m${mod.id} = (() => {\n${mod.body}\nreturn { ${mod.returnEntries} };\n})();`
      );
    }
  }

  if (footer) chunks.push(footer);
  if (wrapIife) chunks.push('})();');

  return chunks.join('\n\n') + '\n';
}
