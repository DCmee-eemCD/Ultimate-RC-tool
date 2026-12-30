// Generated from src/entries/background.js by build.mjs

(() => {
'use strict';

// --- src/features/ocr/background/ocr-background.js ---
const __m1 = (() => {
// Service worker OCR lifecycle: offscreen document management, generation-guarded reset,
// FPT CDN URL validation, and legacy OCR tab management.

let inboxTail = Promise.resolve();
let creating;
let resetting;
let ocrGeneration = 0;

function validateImageUrl(raw) {
  const u = new URL(raw);
  if (u.protocol !== 'https:' || u.hostname !== 'cdn-lab.fpt.edu.vn') {
    throw new Error('OCR only accepts FPT CDN images');
  }
  return u;
}

function resetOcr() {
  if (resetting) return resetting;
  ocrGeneration++;
  resetting = (async () => {
    if (creating) await creating;
    const contexts = await chrome.runtime.getContexts({contextTypes: ['OFFSCREEN_DOCUMENT']});
    if (contexts.length) await chrome.offscreen.closeDocument();
    await chrome.storage.local.set({rc_ocr_status: {workers: 0, langs: '', pending: 0}, rc_ocr_hub_info: ''});
  })().finally(() => { resetting = null; });
  return resetting;
}

async function ensureOffscreen() {
  if (creating) return creating;
  creating = (async () => {
    const contexts = await chrome.runtime.getContexts({contextTypes: ['OFFSCREEN_DOCUMENT']});
    if (!contexts.length) {
      await chrome.offscreen.createDocument({
        url: 'offscreen.html',
        reasons: ['WORKERS', 'BLOBS'],
        justification: 'Run local OCR workers and decode images without opening a browser tab.',
      });
    }
  })();
  try { await creating; } finally { creating = null; }
}

async function offscreen(action, options = {}) {
  if (resetting) await resetting;
  const generation = ocrGeneration;
  await ensureOffscreen();
  if (generation !== ocrGeneration) throw Error('OCR đã được đặt lại. Hãy quét lại.');
  const r = await chrome.runtime.sendMessage({target: 'rc-ocr', action, ...options});
  if (generation !== ocrGeneration) throw Error('OCR đã được đặt lại. Hãy quét lại.');
  if (r?.error) throw Error(r.error);
  return r?.result;
}

function appendJob(job) {
  const run = async () => {
    if (!job || typeof job.id !== 'string') throw new Error('Invalid OCR job');
    if (job.cmd !== 'quit') validateImageUrl(job.url);
    const data = await chrome.storage.local.get('rc_ocr_inbox');
    let list = [];
    try { list = JSON.parse(data.rc_ocr_inbox || '[]'); } catch {}
    list = (Array.isArray(list) ? list : []).filter(j => Date.now() - j.ts < 300000).slice(-30);
    list.push(job);
    await chrome.storage.local.set({rc_ocr_inbox: JSON.stringify(list)});
  };
  const p = inboxTail.then(run, run);
  inboxTail = p;
  return p;
}

async function handleOcrBackground(m, sender, extensionRoot) {
  switch (m.op) {
    case 'ocr': {
      validateImageUrl(m.url);
      if (
        !['eng', 'vie', 'vie+eng'].includes(m.langs) ||
        !Number.isInteger(m.threads) || m.threads < 0 || m.threads > 8 ||
        !Number.isFinite(m.idle) || m.idle < 0 || m.idle > 120
      ) throw Error('Invalid OCR options');
      return {handled: true, result: await offscreen('run', {url: m.url, langs: m.langs, threads: m.threads, idle: m.idle, keepWarm: !!m.keepWarm})};
    }
    case 'ocr-stop':
      return {handled: true, result: await offscreen('stop')};
    case 'ocr-reset':
      await resetOcr();
      return {handled: true, result: undefined};
    case 'ocr-heartbeat':
      return {handled: true, result: undefined};
    case 'ocr-status':
      if (sender.url !== extensionRoot + 'offscreen.html') throw Error('Invalid status sender');
      await chrome.storage.local.set({
        rc_ocr_status: m.status,
        rc_ocr_hub_info: m.status.workers + ' luồng · ' + (m.status.langs || '—') + ' · ' + m.status.backend,
      });
      return {handled: true, result: undefined};
    case 'post-job':
      return {handled: true, result: await appendJob(m.job)};
    case 'open': {
      const u = validateImageUrl(m.url);
      const hash = u.hash.slice(1);
      u.hash = '';
      if (!/^rc-hub(?:&|$)|^rc-ocr=[\w-]+(?:&|$)/.test(hash)) throw new Error('Invalid OCR mode');
      const tab = await chrome.tabs.create({url: extensionRoot + 'ocr.html#' + hash + '&src=' + encodeURIComponent(u.href), active: !!m.active});
      await chrome.storage.session.set({['tab-owner-' + tab.id]: sender.tab?.id});
      return {handled: true, result: tab.id};
    }
    case 'close': {
      const key = 'tab-owner-' + m.tabId;
      const owner = (await chrome.storage.session.get(key))[key];
      if (owner !== sender.tab?.id) throw new Error('Cannot close unrelated tab');
      await chrome.tabs.remove(m.tabId);
      await chrome.storage.session.remove(key);
      return {handled: true, result: undefined};
    }
    case 'close-self':
      if (!sender.url.startsWith(extensionRoot + 'ocr.html')) throw new Error('Invalid OCR tab');
      if (sender.tab?.id) await chrome.tabs.remove(sender.tab.id);
      return {handled: true, result: undefined};
    default:
      return {handled: false};
  }
}

return { validateImageUrl, resetOcr, ensureOffscreen, offscreen, handleOcrBackground };
})();

// --- src/features/updates/background.js ---
const __m2 = (() => {
// Service worker handler for opening the extension-owned updates page.

async function handleUpdatesBackground(m, sender, extensionRoot) {
  if (m.op !== 'updates-open') return {handled: false};
  if (sender.frameId !== 0 || new URL(sender.url).origin !== 'https://fsc-edunext.fpt.edu.vn') {
    throw new Error('Invalid update sender');
  }
  await chrome.tabs.create({url: extensionRoot + 'updates.html', active: true});
  return {handled: true, result: undefined};
}

return { handleUpdatesBackground };
})();

// --- src/core/actions/registry.js ---
const __m6 = (() => {
// Decoupled action and hook registry so features never import each other directly.
const actions = new Map();
const hooks = new Map();

function registerAction(name, fn) {
  actions.set(name, fn);
}

function hasAction(name) {
  return actions.has(name);
}

function runAction(name, ...args) {
  const fn = actions.get(name);
  return fn ? fn(...args) : undefined;
}

function registerHook(name, fn) {
  if (!hooks.has(name)) hooks.set(name, []);
  hooks.get(name).push(fn);
}

function runHook(name, ...args) {
  const list = hooks.get(name);
  if (!list) return [];
  return list.map(fn => fn(...args));
}

return { registerAction, hasAction, runAction, registerHook, runHook };
})();

// --- src/core/config/config.js ---
const __m5 = (() => {
// Shared persisted settings store (`chatKit`) backed by the MAIN-world GM bridge.
const { runHook } = __m6;

const DEFAULTS = {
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
const cfg = Object.assign({}, DEFAULTS);

function save() {
  GM_setValue('chatKit', cfg);
}

async function initConfig() {
  await RC.ready;
  Object.assign(cfg, GM_getValue('chatKit', {}));
  if (cfg.sourceFirst) cfg.wip = false;
  runHook('config:loaded', cfg);
}

function resetConfig() {
  for (const key of Object.keys(cfg)) delete cfg[key];
  Object.assign(cfg, DEFAULTS);
  save();
  return RC.flush().then(() => location.reload());
}

return { DEFAULTS, cfg, save, initConfig, resetConfig };
})();

// --- src/features/backup/schema.js ---
const __m4 = (() => {
// Portable full-settings JSON backup schema and validation (`ultimate-rc-settings` v1).
const { DEFAULTS } = __m5;

const BACKUP_FORMAT = 'ultimate-rc-settings';
const BACKUP_VERSION = 1;
const BACKUP_MAX_BYTES = 25 * 1024 * 1024;
const VID_KEY = 'chatKitBgVid';
const VID_LOCAL = 'rc-vid:local';
const VID_MAX = 14 * 1024 * 1024;
const LLM_KEY = 'rcLlmConfig';

const PALETTE_KEYS = ['primary', 'userBubble', 'botBubble', 'chatBg', 'msgBg', 'panelBg', 'pageBg'];
const COLOR_KEYS = [...PALETTE_KEYS, 'dashboardBg', 'consolePrimary', 'consoleSecondary'];
const BOOL_KEYS = [
  'siteWide', 'replaceBubble', 'autoCopy', 'enterSend', 'wip', 'sourceFirst',
  'autoTheme', 'latexSource', 'glass', 'antiPaste', 'antiCopy', 'qBox',
  'ocrVie', 'ocrEng', 'ocrHub',
];
const RANGES = {
  consoleWidth: [320, 560],
  consoleHeight: [420, 820],
  fontSize: [12, 22],
  bgBlur: [0, 20],
  glassBlur: [0, 30],
  glassAlpha: [15, 90],
  ocrThreads: [0, 16, true],
  hubIdle: [0, 120, true],
};
const ENUMS = {
  imageThemeMode: ['dark', 'light', 'auto'],
  exerciseIntent: ['active', 'submit'],
  uiTab: ['theme', 'feat', 'ocr', 'license'],
};
const ALLOWED_TOP_KEYS = ['format', 'version', 'appVersion', 'exportedAt', 'settings', 'video', 'llm'];
const ALLOWED_LLM_KEYS = ['endpoint', 'model', 'key'];
const OPTIONAL_SETTINGS_KEYS = ['musicUrl', 'themeBasePalette'];
const SETTINGS_KEYS = [...Object.keys(DEFAULTS), ...OPTIONAL_SETTINGS_KEYS];
const HEX_COLOR = /^#[\da-f]{6}$/i;
const DATA_MEDIA = /^data:(?:image\/(?:png|jpeg|gif|webp|avif)|video\/(?:mp4|webm));base64,[A-Za-z0-9+/]*={0,2}$/;
const FONT_FAMILY = /^[\p{L}\p{N}\s,"'-]*$/u;
const HAS_OWN = Object.prototype.hasOwnProperty;

function isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function cleanString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function isValidHttpUrl(value, httpsOnly = false) {
  if (typeof value !== 'string' || !value || /[\s'"\\<>]/.test(value)) return false;
  try {
    const u = new URL(value);
    return httpsOnly ? u.protocol === 'https:' : (u.protocol === 'https:' || u.protocol === 'http:');
  } catch {
    return false;
  }
}

function validateSettingValue(key, value) {
  if (COLOR_KEYS.includes(key)) {
    return typeof value === 'string' && HEX_COLOR.test(value);
  }
  if (HAS_OWN.call(RANGES, key)) {
    const [min, max, requireInt] = RANGES[key];
    return typeof value === 'number' && Number.isFinite(value) && (!requireInt || Number.isInteger(value)) && value >= min && value <= max;
  }
  if (BOOL_KEYS.includes(key)) {
    return typeof value === 'boolean';
  }
  if (HAS_OWN.call(ENUMS, key)) {
    return typeof value === 'string' && ENUMS[key].includes(value);
  }
  if (key === 'fontFamily') {
    return typeof value === 'string' && value.length <= 160 && FONT_FAMILY.test(value);
  }
  if (key === 'bgImage') {
    return typeof value === 'string' && (
      value === '' ||
      value === VID_LOCAL ||
      DATA_MEDIA.test(value) ||
      isValidHttpUrl(value, false)
    );
  }
  if (key === 'autoFor') {
    return typeof value === 'string' && value.length <= BACKUP_MAX_BYTES;
  }
  if (key === 'musicUrl') {
    return typeof value === 'string' && value.length <= 2048 && (
      value === '' || (isValidHttpUrl(value, true) && !/[\x00-\x1f\x7f]/.test(value))
    );
  }
  if (key === 'themeBasePalette') {
    if (value === null) return true;
    if (!isPlainObject(value)) return false;
    return Object.entries(value).every(([pk, pv]) =>
      PALETTE_KEYS.includes(pk) && typeof pv === 'string' && HEX_COLOR.test(pv)
    );
  }
  return false;
}

function buildBackupDoc({chatKit, video, llm, appVersion, exportedAt} = {}) {
  const source = isPlainObject(chatKit) ? chatKit : {};
  const settings = Object.assign({}, DEFAULTS);
  for (const key of SETTINGS_KEYS) {
    if (HAS_OWN.call(source, key) && source[key] !== undefined) {
      if (key === 'themeBasePalette' && isPlainObject(source[key])) {
        const cleanPalette = {};
        for (const pk of PALETTE_KEYS) {
          if (HAS_OWN.call(source[key], pk) && source[key][pk] !== undefined) {
            cleanPalette[pk] = source[key][pk];
          }
        }
        settings.themeBasePalette = cleanPalette;
      } else {
        settings[key] = source[key];
      }
    }
  }
  if (settings.sourceFirst) settings.wip = false;

  const doc = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    appVersion: String(appVersion || ''),
    exportedAt: exportedAt || new Date().toISOString(),
    settings,
  };
  if (settings.bgImage === VID_LOCAL) {
    doc.video = typeof video === 'string' ? video : '';
  }
  doc.llm = {
    endpoint: cleanString(llm?.endpoint),
    model: cleanString(llm?.model),
    key: cleanString(llm?.key),
  };
  return doc;
}

function validateBackupDoc(doc, normalizeEndpoint) {
  if (!isPlainObject(doc) || doc.format !== BACKUP_FORMAT || doc.version !== BACKUP_VERSION || !isPlainObject(doc.settings)) {
    throw new Error('File sao lưu không đúng định dạng hoặc phiên bản.');
  }
  if (Object.keys(doc).some(k => !ALLOWED_TOP_KEYS.includes(k))) {
    throw new Error('File có trường không hợp lệ.');
  }
  if (doc.appVersion !== undefined && (typeof doc.appVersion !== 'string' || doc.appVersion.length > 50)) {
    throw new Error('Phiên bản ứng dụng không hợp lệ.');
  }
  if (doc.exportedAt !== undefined && (typeof doc.exportedAt !== 'string' || doc.exportedAt.length > 64)) {
    throw new Error('Thời gian xuất không hợp lệ.');
  }

  const settings = Object.assign({}, DEFAULTS);
  for (const [key, value] of Object.entries(doc.settings)) {
    if (!SETTINGS_KEYS.includes(key)) {
      throw new Error('Thuộc tính không hợp lệ: ' + key);
    }
    if (!validateSettingValue(key, value)) {
      throw new Error('Giá trị không hợp lệ: ' + key);
    }
    settings[key] = key === 'themeBasePalette' && isPlainObject(value) ? {...value} : value;
  }
  if (settings.sourceFirst) settings.wip = false;

  if (
    settings.bgImage === VID_LOCAL &&
    (typeof doc.video !== 'string' ||
      !/^data:video\/(mp4|webm);base64,/.test(doc.video) ||
      !DATA_MEDIA.test(doc.video) ||
      doc.video.length > Math.ceil(VID_MAX / 3) * 4 + 100)
  ) {
    throw new Error('Video thiếu, sai định dạng hoặc quá 14 MB.');
  }
  if (settings.bgImage !== VID_LOCAL && doc.video !== undefined) {
    throw new Error('Video không khớp cấu hình nền.');
  }

  let llm = null;
  if (doc.llm !== undefined) {
    if (!isPlainObject(doc.llm)) {
      throw new Error('Cấu hình AI không hợp lệ.');
    }
    if (Object.keys(doc.llm).some(k => !ALLOWED_LLM_KEYS.includes(k))) {
      throw new Error('Trường cấu hình AI không hợp lệ.');
    }
    if (doc.llm.endpoint !== undefined && typeof doc.llm.endpoint !== 'string') {
      throw new Error('Endpoint AI không hợp lệ.');
    }
    if (doc.llm.model !== undefined && typeof doc.llm.model !== 'string') {
      throw new Error('Model AI không hợp lệ.');
    }
    if (doc.llm.key !== undefined && typeof doc.llm.key !== 'string') {
      throw new Error('Khóa API không hợp lệ.');
    }
    const endpoint = cleanString(doc.llm.endpoint);
    const model = cleanString(doc.llm.model);
    const key = cleanString(doc.llm.key);
    if (endpoint.length > 2048) throw new Error('Endpoint AI quá dài.');
    if (endpoint) {
      if (typeof normalizeEndpoint !== 'function') {
        throw new Error('Không thể kiểm tra endpoint AI.');
      }
      try {
        normalizeEndpoint(endpoint);
      } catch {
        throw new Error('Endpoint AI không hợp lệ.');
      }
    }
    if (model.length > 200) throw new Error('Model AI quá dài.');
    if (key.length > 4096 || /[\r\n]/.test(key)) throw new Error('Khóa API không hợp lệ.');
    llm = {endpoint, model, key};
  }

  return {
    settings,
    video: settings.bgImage === VID_LOCAL ? doc.video : '',
    llm,
  };
}

return { BACKUP_FORMAT, BACKUP_VERSION, BACKUP_MAX_BYTES, VID_KEY, VID_LOCAL, VID_MAX, LLM_KEY, buildBackupDoc, validateBackupDoc };
})();

// --- src/features/backup/background.js ---
const __m3 = (() => {
// Service worker handler for full-settings backup export/import (strict extension-page sender only).
const { buildBackupDoc, validateBackupDoc, VID_KEY, LLM_KEY } = __m4;

const BACKUP_PAGE = 'settings-backup.html';

async function handleBackupBackground(m, sender, extensionRoot) {
  if (m?.op !== 'settings-backup-export' && m?.op !== 'settings-backup-import') {
    return {handled: false};
  }
  if (sender?.id !== chrome.runtime.id || sender.url !== extensionRoot + BACKUP_PAGE) {
    throw new Error('Untrusted sender');
  }

  const normalizeEndpoint = globalThis.RCEndpoint?.normalize;

  if (m.op === 'settings-backup-export') {
    const stored = await chrome.storage.local.get(['chatKit', VID_KEY, LLM_KEY]);
    const doc = buildBackupDoc({
      chatKit: stored?.chatKit,
      video: stored?.[VID_KEY] || '',
      llm: stored?.[LLM_KEY],
      appVersion: chrome.runtime.getManifest?.()?.version || '',
    });
    validateBackupDoc(doc, normalizeEndpoint);
    return {handled: true, result: doc};
  }

  const parsed = validateBackupDoc(m.doc, normalizeEndpoint);
  const toSave = {
    chatKit: parsed.settings,
    [VID_KEY]: parsed.video || '',
  };
  if (parsed.llm !== null) {
    toSave[LLM_KEY] = parsed.llm.key
      ? {endpoint: parsed.llm.endpoint, model: parsed.llm.model, key: parsed.llm.key}
      : {endpoint: parsed.llm.endpoint, model: parsed.llm.model};
  }
  await chrome.storage.local.set(toSave);
  return {
    handled: true,
    result: {
      imported: true,
      hasLlm: parsed.llm !== null,
      hasKey: Boolean(parsed.llm?.key),
    },
  };
}

return { handleBackupBackground };
})();

// --- src/entries/background.js ---
// Service worker entrypoint: composes core media proxy + palette + isolated feature handlers.
const { handleOcrBackground, ensureOffscreen, offscreen, resetOcr } = __m1;
const { handleUpdatesBackground } = __m2;
const { handleBackupBackground } = __m3;

importScripts('wasm-kernels.js', 'llm-endpoint.js', 'llm.js');

const extensionRoot = chrome.runtime.getURL('');
const trusted = sender =>
  sender.id === chrome.runtime.id &&
  (sender.url?.startsWith(extensionRoot) || new URL(sender.url || 'https://invalid').origin === 'https://fsc-edunext.fpt.edu.vn');

// Expose OCR helpers on globalThis for Playwright smoke tests (`sw.evaluate(() => ensureOffscreen())`).
globalThis.ensureOffscreen = ensureOffscreen;
globalThis.offscreen = offscreen;
globalThis.resetOcr = resetOcr;

async function handle(m, sender) {
  if (!trusted(sender)) throw new Error('Untrusted sender');

  if (m.op === 'llm-settings-open') {
    if (sender.frameId !== 0 || new URL(sender.url).origin !== 'https://fsc-edunext.fpt.edu.vn') {
      throw new Error('Invalid settings sender');
    }
    await chrome.runtime.openOptionsPage();
    return;
  }
  if (m.op?.startsWith('llm-')) return RCLLM.handle(m, sender);

  const updates = await handleUpdatesBackground(m, sender, extensionRoot);
  if (updates.handled) return updates.result;

  const backup = await handleBackupBackground(m, sender, extensionRoot);
  if (backup.handled) return backup.result;

  const ocr = await handleOcrBackground(m, sender, extensionRoot);
  if (ocr.handled) return ocr.result;

  if (m.op === 'palette') {
    if (
      !Array.isArray(m.pixels) ||
      m.pixels.length > 48 * 48 * 4 ||
      m.pixels.length % 4 ||
      m.pixels.some(v => !Number.isInteger(v) || v < 0 || v > 255)
    ) throw new Error('Invalid palette pixels');
    const kernels = await RCWasm.ready;
    if (!kernels) throw new Error('Rust palette unavailable');
    return {colors: kernels.palette(new Uint8ClampedArray(m.pixels)), backend: 'rust'};
  }

  throw new Error('Unsupported operation');
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.target === 'rc-ocr') return;
  handle(m, sender).then(result => reply({result}), e => reply({error: String(e.message || e)}));
  return true;
});

chrome.runtime.onConnect.addListener(port => {
  if (port.name !== 'rc-fetch' || !trusted(port.sender)) { port.disconnect(); return; }
  const controller = new AbortController();
  port.onDisconnect.addListener(() => controller.abort());
  port.onMessage.addListener(async m => {
    try {
      const u = new URL(m.url);
      if (!['https:', 'http:'].includes(u.protocol)) throw new Error('Expected an HTTP(S) media URL');
      const r = await fetch(u, {credentials: 'omit', signal: controller.signal});
      const reader = r.body.getReader();
      let bytes = 0;
      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        bytes += value.length;
        if (bytes > 64 * 1024 * 1024) throw new Error('Media exceeds 64 MB');
        for (let i = 0; i < value.length; i += 32768) {
          port.postMessage({chunk: btoa(String.fromCharCode(...value.subarray(i, i + 32768)))});
        }
      }
      port.postMessage({done: true, status: r.status, type: r.headers.get('content-type') || 'application/octet-stream'});
    } catch (e) {
      try { port.postMessage({error: String(e.message || e)}); } catch {}
    }
  });
});

chrome.tabs.onRemoved.addListener(id => chrome.storage.session.remove('tab-owner-' + id));


})();
