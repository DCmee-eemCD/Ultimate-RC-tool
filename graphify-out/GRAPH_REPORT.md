# Graph Report - Ultimate RC Tool  (2026-12-30)

## Corpus Check
- 145 files · ~144,550 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 29 file(s) not represented in the graph (top: .css 16, (none) 5, .wasm 5)

## Summary
- 2282 nodes · 4450 edges · 112 communities (80 shown, 32 thin omitted)
- Extraction: 89% EXTRACTED · 11% INFERRED · 0% AMBIGUOUS · INFERRED: 477 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4ffe6178`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- i
- theme/index.js
- i
- tesseract-core-lstm.wasm.js
- tesseract-core-simd-lstm.wasm.js
- V
- V
- extension/app.js
- J
- J
- browser.cjs
- tesseract-core-simd.wasm.js
- tesseract-core.wasm.js
- L
- L
- L
- L
- X
- X
- O
- O
- Ultimate RC tools — Chrome extension
- entries/app.js
- llm-settings.js
- O
- O
- ocr-engine.js
- Nb
- Nb
- page/index.js
- manifest.json
- ocr-core.js
- ji
- ji
- Ob
- Ob
- ji
- ji
- ocr-tables-detect.cjs
- $a
- J
- ocr-tables.js
- J
- ref_node_path
- llm.js
- music.cjs
- config.js
- package.json
- ocr-recovery.cjs
- lib.rs
- ocr-queue.js
- Lh
- Lh
- Ab
- Lh
- Ab
- Lh
- createOcrQueue
- settings/llm-settings.js
- K
- schema.js
- llm.cjs
- extension/background.js
- offscreen.js
- $a
- extension/settings-backup.js
- K
- createOcrPipeline
- BYOK short-answer assistant — completed
- ref_node_fs
- bridge-secrets.cjs
- fidelity.cjs
- architecture-boundaries.cjs
- extension/auto-answer.js
- backup/settings-backup.js
- offscreen/offscreen.js
- source-first/index.js
- .Gg
- .Gg
- theme-modes.cjs
- video-csp.cjs
- ai-panel.cjs
- panel/auto-answer.js
- update-release.js
- updates.js
- ocr-fidelity.js
- build.mjs
- ref_node_assert
- updates/update-release.js
- updates/updates.js
- ii
- THIRD-PARTY-NOTICES.md
- BUILD.md
- rc_kernels

## God Nodes (most connected - your core abstractions)
1. `X()` - 66 edges
2. `X()` - 66 edges
3. `V()` - 66 edges
4. `V()` - 66 edges
5. `L()` - 47 edges
6. `L()` - 47 edges
7. `L()` - 47 edges
8. `L()` - 47 edges
9. `i()` - 42 edges
10. `n()` - 38 edges

## Surprising Connections (you probably didn't know these)
- `mountConsoleInner()` --indirect_call--> `paintRange()`  [INFERRED]
  extension/app.js → src/core/utils/dom.js
- `main()` --calls--> `launchExtension()`  [EXTRACTED]
  src/features/assistant/tests/auto-answer.cjs → tests/lib/browser.cjs
- `buildConsoleCss()` --calls--> `copy()`  [EXTRACTED]
  build.mjs → scripts/lib/project.mjs
- `copyStaticSources()` --calls--> `copy()`  [EXTRACTED]
  build.mjs → scripts/lib/project.mjs
- `main()` --calls--> `launchExtension()`  [EXTRACTED]
  src/features/chat-ux/tests/enter-send.cjs → tests/lib/browser.cjs

## Import Cycles
- None detected.

## Communities (112 total, 32 thin omitted)

### Community 0 - "i"
Cohesion: 0.06
Nodes (80): a(), s(), u(), b(), c(), A(), d(), E() (+72 more)

### Community 1 - "theme/index.js"
Cohesion: 0.13
Nodes (40): DEFAULTS, hexToRgb(), hsl2hex(), mix(), paletteFromPixels(), rgb2hsl(), textColorFor(), esc() (+32 more)

### Community 2 - "i"
Cohesion: 0.08
Nodes (57): A(), c(), u(), b(), c(), e(), E(), h() (+49 more)

### Community 3 - "tesseract-core-lstm.wasm.js"
Cohesion: 0.06
Nodes (40): ac(), $b(), bc(), cc(), ci(), Da(), Eb(), fi() (+32 more)

### Community 4 - "tesseract-core-simd-lstm.wasm.js"
Cohesion: 0.07
Nodes (40): ac(), $b(), bc(), cc(), ci(), Da(), Eb(), fi() (+32 more)

### Community 5 - "V"
Cohesion: 0.05
Nodes (5): A(), ii(), S(), V(), Wa()

### Community 6 - "V"
Cohesion: 0.05
Nodes (4): A(), S(), V(), Wa()

### Community 7 - "extension/app.js"
Cohesion: 0.06
Nodes (82): applyDashboardTheme(), applyTheme(), applyToContainer(), autoThemeFrom(), bgSrc(), boot(), checkThemeClock(), containers() (+74 more)

### Community 8 - "J"
Cohesion: 0.08
Nodes (5): di(), I(), J(), K(), Q()

### Community 9 - "J"
Cohesion: 0.08
Nodes (5): di(), I(), J(), K(), Q()

### Community 10 - "browser.cjs"
Cohesion: 0.09
Nodes (24): assert, path, pause(), waitFor(), assert, main(), path, pause() (+16 more)

### Community 11 - "tesseract-core-simd.wasm.js"
Cohesion: 0.06
Nodes (29): ci(), Ea(), Fb(), fi(), gi(), hb(), Ia(), ib() (+21 more)

### Community 12 - "tesseract-core.wasm.js"
Cohesion: 0.06
Nodes (29): ci(), Ea(), Fb(), fi(), gi(), hb(), Ia(), ib() (+21 more)

### Community 17 - "X"
Cohesion: 0.05
Nodes (4): S(), X(), Xa(), z()

### Community 18 - "X"
Cohesion: 0.05
Nodes (4): S(), X(), Xa(), z()

### Community 19 - "O"
Cohesion: 0.07
Nodes (3): M(), N(), O()

### Community 20 - "O"
Cohesion: 0.07
Nodes (3): M(), N(), O()

### Community 21 - "Ultimate RC tools — Chrome extension"
Cohesion: 0.06
Nodes (32): 1. Download and extract, 1. Tải xuống và giải nén, 2. Load the extension, 2. Tải tiện ích, 3. Mở EduNext, 3. Open EduNext, Back up and restore all settings, BYOK short answers (+24 more)

### Community 22 - "entries/app.js"
Cohesion: 0.16
Nodes (21): initConfig(), mountConsoleShell(), log(), tgHtml(), whenBody(), boot(), initAntiBlock(), initEnterSend() (+13 more)

### Community 23 - "llm-settings.js"
Cohesion: 0.38
Nodes (14): applyConfig(), clearKey(), endpointError(), init(), loadConfig(), resetKeyInput(), safeError(), saveConfig() (+6 more)

### Community 26 - "ocr-engine.js"
Cohesion: 0.13
Nodes (29): cellHasInk(), centerRun(), cleanCellText(), createOcrPipeline(), buildResult(), ocrPipeline(), recognizeStrips(), cropCell() (+21 more)

### Community 27 - "Nb"
Cohesion: 0.14
Nodes (17): Ab(), d(), Db(), e(), h(), Ha(), Ia(), Nb() (+9 more)

### Community 28 - "Nb"
Cohesion: 0.14
Nodes (17): Ab(), d(), Db(), e(), h(), Ha(), Ia(), Nb() (+9 more)

### Community 29 - "page/index.js"
Cohesion: 0.29
Nodes (8): registerHook(), mountBackupUI(), closeHub(), hubAlive(), initOcrRuntime(), mountOcrUI(), renderStatusFn(), OCR_BUBBLE_CSS

### Community 30 - "manifest.json"
Cohesion: 0.09
Nodes (21): background, service_worker, content_scripts, content_security_policy, extension_pages, declarative_net_request, rule_resources, description (+13 more)

### Community 31 - "ocr-core.js"
Cohesion: 0.14
Nodes (29): cellHasInk(), centerRun(), cleanCellText(), createOcrPipeline(), buildResult(), ocrPipeline(), recognizeStrips(), cropCell() (+21 more)

### Community 32 - "ji"
Cohesion: 0.10
Nodes (6): ai(), ei(), hi(), ji(), Sh(), Ya()

### Community 33 - "ji"
Cohesion: 0.10
Nodes (6): ai(), ei(), hi(), ji(), Sh(), Ya()

### Community 34 - "Ob"
Cohesion: 0.22
Nodes (14): Bb(), d(), e(), Eb(), Ja(), Ob(), g(), h() (+6 more)

### Community 35 - "Ob"
Cohesion: 0.22
Nodes (14): Bb(), d(), e(), Eb(), Ja(), Ob(), g(), h() (+6 more)

### Community 36 - "ji"
Cohesion: 0.10
Nodes (6): ai(), ei(), hi(), ji(), Sh(), Za()

### Community 37 - "ji"
Cohesion: 0.10
Nodes (6): ai(), ei(), hi(), ji(), Sh(), Za()

### Community 38 - "ocr-tables-detect.cjs"
Cohesion: 0.15
Nodes (11): assert, FakeCanvas, FakeContext, fs, horizontal(), ink(), makeFixture(), parseColor() (+3 more)

### Community 39 - "$a"
Cohesion: 0.24
Nodes (3): $a(), h(), ya()

### Community 40 - "J"
Cohesion: 0.10
Nodes (4): di(), I(), J(), Q()

### Community 41 - "ocr-tables.js"
Cohesion: 0.23
Nodes (18): cellHasInk(), centerRun(), cleanCellText(), cropCell(), detectOcrTableGrids(), extractGrid(), extractOcrTables(), imageDataOf() (+10 more)

### Community 42 - "J"
Cohesion: 0.10
Nodes (4): di(), I(), J(), Q()

### Community 43 - "ref_node_path"
Cohesion: 0.06
Nodes (21): assert, fs, path, {pathToFileURL}, {performance}, ROOT, vm, assert (+13 more)

### Community 44 - "llm.js"
Cohesion: 0.26
Nodes (19): answerContent(), answerQuestion(), assertSender(), cleanString(), createTimeoutSignal(), endpointForRequest(), error(), finalAnswer() (+11 more)

### Community 45 - "music.cjs"
Cohesion: 0.11
Nodes (4): assert, assert, fs, path

### Community 46 - "config.js"
Cohesion: 0.17
Nodes (18): actions, hooks, registerAction(), runAction(), runHook(), cfg, resetConfig(), save() (+10 more)

### Community 47 - "package.json"
Cohesion: 0.13
Nodes (17): devDependencies, daisyui@^5.8.0, tailwindcss@^4.3.5, @tailwindcss/cli@^4.3.5, private, scripts, build, check (+9 more)

### Community 48 - "ocr-recovery.cjs"
Cohesion: 0.12
Nodes (9): assert, ensureLoaded(), fs, path, {pathToFileURL}, ROOT, setup(), {test} (+1 more)

### Community 49 - "lib.rs"
Cohesion: 0.17
Nodes (8): Buffers, color(), dimensions(), figures(), hsl(), MAX_BYTES, palette(), strips()

### Community 50 - "ocr-queue.js"
Cohesion: 0.17
Nodes (10): applyToContainer(), CHECK, COPY, PICTURE, renderOcrTable(), TEXT, PART_RE, RES_RE (+2 more)

### Community 51 - "Lh"
Cohesion: 0.14
Nodes (4): bi(), Lh(), Y(), Zh()

### Community 52 - "Lh"
Cohesion: 0.14
Nodes (4): bi(), Lh(), Y(), Zh()

### Community 53 - "Ab"
Cohesion: 0.37
Nodes (14): Ab(), ac(), $b(), bc(), C(), cc(), dc(), Qb() (+6 more)

### Community 54 - "Lh"
Cohesion: 0.14
Nodes (4): bi(), Lh(), Y(), Zh()

### Community 55 - "Ab"
Cohesion: 0.37
Nodes (14): Ab(), ac(), $b(), bc(), C(), cc(), dc(), Qb() (+6 more)

### Community 56 - "Lh"
Cohesion: 0.14
Nodes (4): bi(), Lh(), Y(), Zh()

### Community 57 - "createOcrQueue"
Cohesion: 0.33
Nodes (15): createOcrQueue(), allChatUrls(), combinedFor(), enqueue(), finalizeGroup(), forceScan(), noteUrl(), partsFor() (+7 more)

### Community 58 - "settings/llm-settings.js"
Cohesion: 0.38
Nodes (14): applyConfig(), clearKey(), endpointError(), init(), loadConfig(), resetKeyInput(), safeError(), saveConfig() (+6 more)

### Community 60 - "schema.js"
Cohesion: 0.05
Nodes (63): extensionRoot, handle(), trusted(), answerContent(), answerQuestion(), assertSender(), cleanString(), createTimeoutSignal() (+55 more)

### Community 61 - "llm.cjs"
Cohesion: 0.16
Nodes (13): assert, childSender, context, fs, jsonResponse(), main(), pageSender, plain() (+5 more)

### Community 62 - "extension/background.js"
Cohesion: 0.16
Nodes (19): appendJob(), buildBackupDoc(), cleanString(), ensureOffscreen(), handle(), handleBackupBackground(), handleOcrBackground(), handleUpdatesBackground() (+11 more)

### Community 63 - "offscreen.js"
Cohesion: 0.38
Nodes (9): cache, dispose(), enqueue(), inFlight, pool(), remember(), run(), status() (+1 more)

### Community 64 - "$a"
Cohesion: 0.24
Nodes (3): $a(), h(), ya()

### Community 66 - "extension/settings-backup.js"
Cohesion: 0.64
Nodes (7): init(), onExport(), onImportFile(), safeError(), send(), setBusy(), setStatus()

### Community 68 - "createOcrPipeline"
Cohesion: 0.32
Nodes (7): jsComputeStripChunks(), jsExtractFigures(), jsPreprocessPixels(), createOcrPipeline(), buildResult(), ocrPipeline(), recognizeStrips()

### Community 70 - "BYOK short-answer assistant — completed"
Cohesion: 0.17
Nodes (11): Architecture decided, BYOK short-answer assistant — completed, Critical security issue to fix BEFORE storing a key, Current completion status, Current status (supersedes the checkpoint below), Historical checkpoint — retained for context only, Live DOM verified through Browser MCP, Prior completed UI work (preserve) (+3 more)

### Community 71 - "ref_node_fs"
Cohesion: 0.07
Nodes (23): fs, assert, path, assert, fs, assert, fs, assert (+15 more)

### Community 72 - "bridge-secrets.cjs"
Cohesion: 0.17
Nodes (10): assert, context, fs, listeners, path, posted, source, stored (+2 more)

### Community 73 - "fidelity.cjs"
Cohesion: 0.18
Nodes (10): assert, canvas, exact, fiberSrc, fs, message, owner, path (+2 more)

### Community 74 - "architecture-boundaries.cjs"
Cohesion: 0.18
Nodes (9): assert, CORE_DIR, FEATURES_DIR, fs, path, ROOT, SRC, violations (+1 more)

### Community 75 - "extension/auto-answer.js"
Cohesion: 0.50
Nodes (8): answer(), firstMessageContext(), isQuestionText(), messageHints(), mount(), questionText(), snapshot(), stripDebugIds()

### Community 76 - "backup/settings-backup.js"
Cohesion: 0.64
Nodes (7): init(), onExport(), onImportFile(), safeError(), send(), setBusy(), setStatus()

### Community 77 - "offscreen/offscreen.js"
Cohesion: 0.38
Nodes (9): cache, dispose(), enqueue(), inFlight, pool(), remember(), run(), status() (+1 more)

### Community 78 - "source-first/index.js"
Cohesion: 0.56
Nodes (7): CONT_SEL, containers(), latexSourceOf(), originalResult(), texCandidates(), urlOfContainer(), initSourceFirstRuntime()

### Community 81 - "theme-modes.cjs"
Cohesion: 0.25
Nodes (4): assert, flushAndReload(), fs, openPanel()

### Community 82 - "video-csp.cjs"
Cohesion: 0.25
Nodes (6): assert, forge, fs, https, localForge, path

### Community 83 - "ai-panel.cjs"
Cohesion: 0.29
Nodes (6): assert, assertInViewport(), assertVisibleBounds(), BOT_PATHS, path, THEME_TOKENS

### Community 84 - "panel/auto-answer.js"
Cohesion: 0.50
Nodes (8): answer(), firstMessageContext(), isQuestionText(), messageHints(), mount(), questionText(), snapshot(), stripDebugIds()

### Community 86 - "update-release.js"
Cohesion: 1.00
Nodes (3): compare(), select(), version()

### Community 87 - "updates.js"
Cohesion: 0.83
Nodes (3): checkRelease(), downloadState(), startDownload()

### Community 88 - "ocr-fidelity.js"
Cohesion: 0.53
Nodes (5): emojiSignature(), notoEmojiReferences, protectGlyphs(), recognizeEmoji(), repairOcrText()

### Community 89 - "build.mjs"
Cohesion: 0.21
Nodes (13): buildConsoleCss(), copyStaticSources(), {version}, bundleEsm(), visit(), parseSpecifiers(), transformModule(), copy() (+5 more)

### Community 92 - "ref_node_assert"
Cohesion: 0.09
Nodes (18): assert, assert, fs, assert, main(), assert, assert, fs (+10 more)

### Community 95 - "updates/update-release.js"
Cohesion: 1.00
Nodes (3): compare(), select(), version()

### Community 96 - "updates/updates.js"
Cohesion: 0.83
Nodes (3): checkRelease(), downloadState(), startDownload()

## Knowledge Gaps
- **1 isolated node(s):** `rc_kernels`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 883 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **32 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `F()` connect `i` to `Ob`, `Ob`, `Nb`, `Nb`?**
  _High betweenness centrality (0.072) - this node is a cross-community bridge._
- **What connects `rc_kernels` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `i` be split into smaller, more focused modules?**
  _Cohesion score 0.06225520511234797 - nodes in this community are weakly interconnected._
- **Why does `paintRange()` connect `config.js` to `entries/app.js`, `extension/app.js`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Should `theme/index.js` be split into smaller, more focused modules?**
  _Cohesion score 0.1276595744680851 - nodes in this community are weakly interconnected._
- **Why does `mountConsoleInner()` connect `extension/app.js` to `config.js`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **Should `i` be split into smaller, more focused modules?**
  _Cohesion score 0.07603603603603604 - nodes in this community are weakly interconnected._