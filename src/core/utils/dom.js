// Shared page DOM, logging, escaping, range fill, and toast helpers.

export const log = (...a) => console.log('%c[RC]', 'color:#f59e0b', ...a);

export const whenBody = fn => (document.body ? fn() : document.addEventListener('DOMContentLoaded', fn, {once: true}));

export const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export const paintRange = e => {
  if (e?.type === 'range') {
    e.style.setProperty('--fill', 100 * (+e.value - (+e.min)) / (+e.max - (+e.min)) + '%');
  }
};

export function tgHtml([k, t, d, sub], cfg) {
  return `<label class="tg${sub ? ' sub' : ''}" data-tg="${k}"><div><b>${t}</b><span>${d}</span></div><input type="checkbox" data-k="${k}" ${cfg[k] !== false && cfg[k] ? 'checked' : ''}><i class="sl"></i></label>`;
}

let toastEl = null;
let toastT = 0;

export function toast(msg) {
  whenBody(() => {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.style.cssText = 'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:2147483647;max-width:360px;padding:8px 14px;border-radius:10px;background:#0f172a;color:#fff;font:12px/1.4 sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.3);pointer-events:none;transition:opacity .2s;';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.style.opacity = '1';
    clearTimeout(toastT);
    toastT = setTimeout(() => { toastEl.style.opacity = '0'; }, 3500);
  });
}
