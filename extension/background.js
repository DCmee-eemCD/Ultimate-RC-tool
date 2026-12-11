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

// --- src/entries/background.js ---
// Service worker entrypoint: composes core media proxy + palette + isolated feature handlers.
const { handleOcrBackground, ensureOffscreen, offscreen, resetOcr } = __m1;
const { handleUpdatesBackground } = __m2;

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
