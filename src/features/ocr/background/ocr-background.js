// Service worker OCR lifecycle: offscreen document management, generation-guarded reset,
// FPT CDN URL validation, and legacy OCR tab management.

let inboxTail = Promise.resolve();
let creating;
let resetting;
let ocrGeneration = 0;

export function validateImageUrl(raw) {
  const u = new URL(raw);
  if (u.protocol !== 'https:' || u.hostname !== 'cdn-lab.fpt.edu.vn') {
    throw new Error('OCR only accepts FPT CDN images');
  }
  return u;
}

export function resetOcr() {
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

export async function ensureOffscreen() {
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

export async function offscreen(action, options = {}) {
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

export async function handleOcrBackground(m, sender, extensionRoot) {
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
