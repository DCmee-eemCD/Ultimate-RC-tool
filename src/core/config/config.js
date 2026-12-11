// Shared persisted settings store (`chatKit`) backed by the MAIN-world GM bridge.
import {runHook} from '../actions/registry.js';

export const DEFAULTS = {
  dashboardBg: '#1e293b',
  consolePrimary: '#78a6ff',
  consoleSecondary: '#b6a0ff',
  consoleWidth: 380,
  consoleHeight: 620,
  imageThemeMode: 'dark',
  primary: '#2563eb',
  userBubble: '#dbeafe',
  botBubble: '#ffffff',
  chatBg: '#f8fafc',
  msgBg: '#ffffff',
  panelBg: '#ffffff',
  pageBg: '#ffffff',
  siteWide: true,
  replaceBubble: true,
  autoCopy: true,
  fontSize: 15,
  fontFamily: '',
  bgImage: '',
  bgBlur: 0,
  enterSend: true,
  exerciseIntent: 'active',
  wip: false,
  sourceFirst: true,
  uiTab: 'theme',
  autoTheme: true,
  autoFor: '',
  latexSource: true,
  glass: false,
  glassBlur: 14,
  glassAlpha: 55,
  antiPaste: true,
  antiCopy: true,
  qBox: true,
  ocrVie: true,
  ocrEng: true,
  ocrThreads: 0,
  ocrHub: true,
  hubIdle: 10,
};

// Pre-seeded synchronously so document-start listeners work before RC.ready resolves.
export const cfg = Object.assign({}, DEFAULTS);

export function save() {
  GM_setValue('chatKit', cfg);
}

export async function initConfig() {
  await RC.ready;
  Object.assign(cfg, GM_getValue('chatKit', {}));
  if (cfg.sourceFirst) cfg.wip = false;
  runHook('config:loaded', cfg);
}

export function resetConfig() {
  for (const key of Object.keys(cfg)) delete cfg[key];
  Object.assign(cfg, DEFAULTS);
  save();
  return RC.flush().then(() => location.reload());
}
