// Portable full-settings JSON backup schema and validation (`ultimate-rc-settings` v1).
import {DEFAULTS} from '../../core/config/config.js';

export const BACKUP_FORMAT = 'ultimate-rc-settings';
export const BACKUP_VERSION = 1;
export const BACKUP_MAX_BYTES = 25 * 1024 * 1024;
export const VID_KEY = 'chatKitBgVid';
export const VID_LOCAL = 'rc-vid:local';
export const VID_MAX = 14 * 1024 * 1024;
export const LLM_KEY = 'rcLlmConfig';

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

export function buildBackupDoc({chatKit, video, llm, appVersion, exportedAt} = {}) {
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

export function validateBackupDoc(doc, normalizeEndpoint) {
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
