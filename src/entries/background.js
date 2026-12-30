// Service worker entrypoint: composes core media proxy + palette + isolated feature handlers.
import {handleOcrBackground, ensureOffscreen, offscreen, resetOcr} from '../features/ocr/background/ocr-background.js';
import {handleUpdatesBackground} from '../features/updates/background.js';
import {handleBackupBackground} from '../features/backup/background.js';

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
