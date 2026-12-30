// MAIN-world page entrypoint: composes core infrastructure and isolated features.
import {initConfig} from '../core/config/config.js';
import {log, whenBody} from '../core/utils/dom.js';
import {mountConsoleShell} from '../core/console/console-shell.js';
import {initChatUxEarly, initChatUxRuntime, mountChatUxUI} from '../features/chat-ux/index.js';
import {initThemeRuntime, mountThemeUI} from '../features/theme/index.js';
import {mountBackupUI} from '../features/backup/page-trigger.js';
import {initNavIcons} from '../features/nav-icons/index.js';
import {initSourceFirstRuntime, mountSourceFirstUI} from '../features/source-first/index.js';
import {initOcrRuntime, mountOcrUI} from '../features/ocr/page/index.js';
import {mountUpdatesTrigger} from '../features/updates/page-trigger.js';
import {mountMusicUI} from '../features/music/index.js';
import {mountCommandUI} from '../features/command/index.js';
import {mountLicenseUI} from '../features/license/index.js';

const HUB_VER = __HUB_VER__;

// Register document-start capture guards immediately before async storage resolves.
initChatUxEarly();

async function boot() {
  await initConfig();

  // Initialize feature runtimes (order-independent through core action/hook registry).
  initSourceFirstRuntime();
  initOcrRuntime();
  initThemeRuntime();
  initChatUxRuntime();
  initNavIcons();

  whenBody(() => {
    mountConsoleShell(consoleCtx => {
      mountUpdatesTrigger(consoleCtx);
      mountChatUxUI(consoleCtx);
      mountThemeUI(consoleCtx);
      mountBackupUI(consoleCtx);
      mountSourceFirstUI(consoleCtx);
      mountOcrUI(consoleCtx);
      mountLicenseUI(consoleCtx);
      mountMusicUI(consoleCtx);
      mountCommandUI(consoleCtx);
    });
  });

  log(`Ultimate RC tools v${HUB_VER} sẵn sàng`);
}

boot();
