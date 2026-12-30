// Builds the loadable MV3 extension/ folder from the feature-isolated src/ tree.
// Run with `npm run build` (works from any working directory).
import {execFileSync} from 'node:child_process';
import {ROOT, resolve, readText, readBase64, writeText, copy} from './scripts/lib/project.mjs';
import {bundleEsm} from './scripts/lib/bundle-esm.mjs';

function buildConsoleCss() {
  execFileSync(process.execPath, [
    'node_modules/@tailwindcss/cli/dist/index.mjs',
    '-i', 'src/core/styles/console.css',
    '-o', 'extension/console.css',
    '--minify',
  ], {cwd: ROOT, stdio: 'inherit'});
  return Promise.all([
    copy('node_modules/daisyui/LICENSE', 'extension/DAISYUI-LICENSE.txt'),
    copy('node_modules/tailwindcss/LICENSE', 'extension/TAILWIND-LICENSE.txt'),
  ]);
}

async function copyStaticSources() {
  const files = [
    ['src/core/runtime/runtime.js', 'extension/runtime.js'],
    ['src/core/bridge/bridge.js', 'extension/bridge.js'],
    ['src/core/wasm/wasm-kernels.js', 'extension/wasm-kernels.js'],
    ['src/features/ocr/offscreen/offscreen.html', 'extension/offscreen.html'],
    ['src/features/ocr/offscreen/offscreen-runtime.js', 'extension/offscreen-runtime.js'],
    ['src/features/ocr/offscreen/offscreen.js', 'extension/offscreen.js'],
    ['src/features/ocr/offscreen/ocr.html', 'extension/ocr.html'],
    ['src/features/ocr/offscreen/ocr-runtime.js', 'extension/ocr-runtime.js'],
    ['src/features/assistant/shared/llm-endpoint.js', 'extension/llm-endpoint.js'],
    ['src/features/assistant/background/llm.js', 'extension/llm.js'],
    ['src/features/assistant/settings/llm-settings.html', 'extension/llm-settings.html'],
    ['src/features/assistant/settings/llm-settings.js', 'extension/llm-settings.js'],
    ['src/features/assistant/settings/llm-settings.css', 'extension/llm-settings.css'],
    ['src/features/updates/update-release.js', 'extension/update-release.js'],
    ['src/features/updates/updates.html', 'extension/updates.html'],
    ['src/features/updates/updates.js', 'extension/updates.js'],
    ['src/features/updates/updates.css', 'extension/updates.css'],
    ['src/features/backup/settings-backup.html', 'extension/settings-backup.html'],
    ['src/features/backup/settings-backup.js', 'extension/settings-backup.js'],
    ['src/features/backup/settings-backup.css', 'extension/settings-backup.css'],
  ];
  await Promise.all(files.map(([from, to]) => copy(from, to)));
}

await buildConsoleCss();
await copyStaticSources();

const {version} = JSON.parse(await readText('extension/manifest.json'));
const consoleCss = await readText('extension/console.css');
const assistantCss = await readText('src/features/assistant/panel/assistant.css');
const gearIconB64 = await readBase64('extension/icons/icon-48.png');

// Isolated AI assistant bundle (injects compiled console + assistant CSS into shadow root).
const autoAnswerSrc = await readText('src/features/assistant/panel/auto-answer.js');
if (!autoAnswerSrc.includes('/* RC_ANSWER_CSS */')) {
  throw new Error('assistant styles marker /* RC_ANSWER_CSS */ not found');
}
await writeText(
  'extension/auto-answer.js',
  autoAnswerSrc.replace('/* RC_ANSWER_CSS */', () => JSON.stringify(consoleCss + '\n' + assistantCss))
);

// OCR pipelines (shared fidelity + table modules prepended inside their IIFE scope).
const fidelitySource = await readText('src/features/ocr/engine/ocr-fidelity.js');
const tableSource = await readText('src/features/ocr/engine/ocr-tables.js');
const ocrHelpersPrelude = `${tableSource}\n\n${fidelitySource}\n`;

const ocrCore = await bundleEsm(resolve('src/features/ocr/engine/ocr-core-entry.js'), {
  banner: '// Generated from src/features/ocr/engine/ by build.mjs',
  wrapIife: true,
});
await writeText(
  'extension/ocr-core.js',
  ocrCore.replace("'use strict';", () => `'use strict';\n${ocrHelpersPrelude}`)
);

const ocrEngine = await bundleEsm(resolve('src/features/ocr/engine/ocr-engine-entry.js'), {
  define: {__HUB_VER__: JSON.stringify(version)},
  banner: '// Generated from src/features/ocr/engine/ by build.mjs',
  wrapIife: true,
});
await writeText(
  'extension/ocr-engine.js',
  ocrEngine.replace("'use strict';", () => `'use strict';\n${ocrHelpersPrelude}`)
);

// Service worker bundle.
const backgroundBundle = await bundleEsm(resolve('src/entries/background.js'), {
  banner: '// Generated from src/entries/background.js by build.mjs',
  wrapIife: true,
});
await writeText('extension/background.js', backgroundBundle);

// MAIN-world page app bundle.
const appBundle = await bundleEsm(resolve('src/entries/app.js'), {
  define: {
    __HUB_VER__: JSON.stringify(version),
    __CONSOLE_CSS__: JSON.stringify(consoleCss),
    __GEAR_ICON_B64__: JSON.stringify(gearIconB64),
  },
  banner: '// Generated from src/entries/app.js by build.mjs',
  wrapIife: true,
});
await writeText('extension/app.js', appBundle);

console.log(`Built extension ${version} from modular src/ architecture.`);
