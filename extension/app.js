// Generated from src/entries/app.js by build.mjs

(() => {
'use strict';

// --- src/core/actions/registry.js ---
const __m14 = (() => {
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
const __m1 = (() => {
// Shared persisted settings store (`chatKit`) backed by the MAIN-world GM bridge.
const { runHook } = __m14;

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

// --- src/core/utils/dom.js ---
const __m2 = (() => {
// Shared page DOM, logging, escaping, range fill, and toast helpers.

const log = (...a) => console.log('%c[RC]', 'color:#f59e0b', ...a);

const whenBody = fn => (document.body ? fn() : document.addEventListener('DOMContentLoaded', fn, {once: true}));

const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const paintRange = e => {
  if (e?.type === 'range') {
    e.style.setProperty('--fill', 100 * (+e.value - (+e.min)) / (+e.max - (+e.min)) + '%');
  }
};

function tgHtml([k, t, d, sub], cfg) {
  return `<label class="tg${sub ? ' sub' : ''}" data-tg="${k}"><div><b>${t}</b><span>${d}</span></div><input type="checkbox" data-k="${k}" ${cfg[k] !== false && cfg[k] ? 'checked' : ''}><i class="sl"></i></label>`;
}

let toastEl = null;
let toastT = 0;

function toast(msg) {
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

return { log, whenBody, esc, paintRange, tgHtml, toast };
})();

// --- src/core/console/panel-layout.js ---
const __m15 = (() => {
// Shared across the page and isolated extension worlds through DOM events.
// Companion panels opt in with data-rc-panel / data-rc-launcher,
// then dispatch rc-panel-layout after opening or closing.

function initPanelLayout(host, panel) {
  host.setAttribute('data-rc-panel-host', '');
  let companionOrder = [];
  let layoutFrame = 0;
  const previousPositions = new WeakMap();
  const motions = new WeakMap();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const setStyle = (el, name, value) => {
    if (el.style[name] !== value) el.style[name] = value;
  };

  const performCompanionLayout = () => {
    layoutFrame = 0;
    const roots = [...document.querySelectorAll('[data-rc-panel-host]')].map(el => el.shadowRoot).filter(Boolean);
    const panels = roots.flatMap(r => [...r.querySelectorAll('[data-rc-panel]')]);
    const opened = panels.filter(el => !el.hidden);
    companionOrder = companionOrder.filter(el => opened.includes(el));
    for (const el of opened) if (!companionOrder.includes(el)) companionOrder.push(el);

    const rect = panel.getBoundingClientRect();
    const top = Math.max(12, rect.top);
    let edge = rect.right + 12;
    const placements = [];
    for (const el of companionOrder) {
      const width = Math.min(340, innerWidth - 24);
      const left = Math.max(12, Math.min(edge, innerWidth - width - 12));
      placements.push({el, left, top, height: Math.max(80, innerHeight - top - 12)});
      edge += width + 12;
    }

    const launchers = roots.flatMap(r => [...r.querySelectorAll('[data-rc-launcher]')]);
    launchers.sort((a, b) => Number(a.dataset.rcLauncher) - Number(b.dataset.rcLauncher));
    let slot = 0;
    const visibleLauncherCount = launchers.filter(el => !el.hidden).length;
    for (const el of launchers) {
      if (el.hidden) continue;
      const beside = edge + 44 <= innerWidth - 12;
      placements.push({
        el,
        left: beside ? edge : Math.max(12, Math.min(edge, innerWidth - 56)),
        top: beside
          ? Math.min(innerHeight - 56, top + slot * 52)
          : Math.max(12, Math.min(innerHeight - 56, rect.bottom + 8 - (visibleLauncherCount - slot) * 52)),
      });
      slot++;
    }

    for (const item of placements) {
      const previous = previousPositions.get(item.el);
      if (previous && (previous.left !== item.left || previous.top !== item.top)) {
        item.from = item.el.getBoundingClientRect();
      }
    }

    const visible = new Set(placements.map(item => item.el));
    for (const el of [...panels, ...launchers]) {
      if (!visible.has(el)) {
        previousPositions.delete(el);
        motions.get(el)?.cancel();
        motions.delete(el);
      }
    }

    for (const {el, left, top: itemTop, height, from} of placements) {
      const entering = !previousPositions.has(el) && el.hasAttribute('data-rc-panel');
      setStyle(el, 'left', left + 'px');
      setStyle(el, 'top', itemTop + 'px');
      if (height !== undefined) setStyle(el, 'maxHeight', height + 'px');
      if (from) {
        motions.get(el)?.cancel();
        if (!reducedMotion.matches && !panel.classList.contains('is-resizing') && !panel.classList.contains('is-size-preset')) {
          motions.set(el, el.animate([
            {translate: `${from.left - left}px ${from.top - itemTop}px`},
            {translate: '0px 0px'},
          ], {duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)'}));
        }
      }
      if (entering && !reducedMotion.matches) {
        motions.set(el, el.animate([
          {opacity: 0, translate: '0px 6px'},
          {opacity: 1, translate: '0px 0px'},
        ], {duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)'}));
      }
      previousPositions.set(el, {left, top: itemTop});
    }
  };

  const layoutCompanions = () => {
    if (!layoutFrame) layoutFrame = requestAnimationFrame(performCompanionLayout);
  };
  window.addEventListener('rc-panel-layout', layoutCompanions);
  return {layoutCompanions};
}

return { initPanelLayout };
})();

// --- src/core/console/console-size.js ---
const __m16 = (() => {
// Console size presets, corner resize handle, keyboard resize, and Escape rollback.
const { cfg, save } = __m1;
const { runAction } = __m14;

function mountConsoleSize({$, panel}) {
  const sizeBar = document.createElement('div');
  sizeBar.className = 'console-sizebar';
  sizeBar.setAttribute('role', 'group');
  sizeBar.setAttribute('aria-label', 'Kích thước bảng');
  const sizePresets = [['Gọn', 320, 520], ['Mặc định', 380, 620], ['Rộng', 560, 820]];
  const sizeButtons = sizePresets.map(([label, width, height], index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sm ui-btn ui-btn-sm';
    button.textContent = label;
    button.dataset.sizePreset = index;
    if (index === 1) button.id = 'rc-size-reset';
    button.addEventListener('click', () => { setConsoleSize(width, height, true); save(); });
    sizeBar.append(button);
    return button;
  });
  const sizeReadout = document.createElement('span');
  sizeReadout.className = 'console-size-readout';
  sizeBar.append(sizeReadout);
  $('.ft').before(sizeBar);

  const grip = document.createElement('button');
  grip.type = 'button';
  grip.id = 'rc-size-grip';
  grip.className = 'ui-btn ui-btn-ghost console-size-grip';
  grip.setAttribute('aria-label', 'Đổi kích thước bảng');
  grip.setAttribute('aria-describedby', 'rc-size-help');
  grip.title = 'Kéo để đổi kích thước · Nhấp đúp để đặt lại';
  grip.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M8 4h12v12M20 4 5 19"/></svg>';
  const sizeHelp = document.createElement('span');
  sizeHelp.id = 'rc-size-help';
  sizeHelp.className = 'console-size-help';
  sizeHelp.textContent = 'Kéo góc trên bên phải. Dùng phím mũi tên; Shift để đổi nhanh. Escape để hủy.';
  panel.append(grip, sizeHelp);

  let sizeDrag = null;
  let sizeFrame = 0;
  const sizeLimits = () => ({width: Math.min(560, innerWidth - 32), height: Math.min(820, innerHeight - 96)});

  const setConsoleSize = (width, height, animate = false) => {
    panel.classList.toggle('is-size-preset', animate);
    cfg.consoleWidth = Math.max(320, Math.min(560, Math.round(width)));
    cfg.consoleHeight = Math.max(420, Math.min(820, Math.round(height)));
    $('.w').style.setProperty('--console-width', cfg.consoleWidth + 'px');
    $('.w').style.setProperty('--console-height', cfg.consoleHeight + 'px');
    sizeButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(
      cfg.consoleWidth === sizePresets[i][1] && cfg.consoleHeight === sizePresets[i][2])));
  };

  const syncSizeReadout = () => {
    if (!panel.classList.contains('open')) return;
    sizeReadout.textContent = panel.offsetWidth + ' × ' + panel.offsetHeight;
    sizeButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(
      cfg.consoleWidth === sizePresets[i][1] && cfg.consoleHeight === sizePresets[i][2])));
  };
  new ResizeObserver(syncSizeReadout).observe(panel);

  const paintSizeDrag = () => {
    sizeFrame = 0;
    if (!sizeDrag || !sizeDrag.moved) return;
    const limits = sizeLimits();
    setConsoleSize(
      Math.min(limits.width, sizeDrag.width + sizeDrag.x - sizeDrag.startX),
      Math.min(limits.height, sizeDrag.height + sizeDrag.startY - sizeDrag.y)
    );
  };

  const finishSizeDrag = cancel => {
    if (!sizeDrag) return;
    cancelAnimationFrame(sizeFrame);
    sizeFrame = 0;
    if (cancel) setConsoleSize(sizeDrag.savedWidth, sizeDrag.savedHeight);
    else if (sizeDrag.moved) { paintSizeDrag(); save(); }
    const pointerId = sizeDrag.pointerId;
    sizeDrag = null;
    panel.classList.remove('is-resizing');
    if (grip.hasPointerCapture(pointerId)) grip.releasePointerCapture(pointerId);
  };

  grip.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary || sizeDrag) return;
    e.preventDefault();
    grip.focus({preventScroll: true});
    panel.classList.remove('is-size-preset');
    const rect = {width: panel.offsetWidth, height: panel.offsetHeight};
    sizeDrag = {
      pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY,
      width: rect.width, height: rect.height, savedWidth: cfg.consoleWidth, savedHeight: cfg.consoleHeight,
    };
    grip.setPointerCapture(e.pointerId);
    panel.classList.add('is-resizing');
  });

  grip.addEventListener('pointermove', e => {
    if (!sizeDrag || e.pointerId !== sizeDrag.pointerId) return;
    sizeDrag.x = e.clientX;
    sizeDrag.y = e.clientY;
    sizeDrag.moved ||= Math.hypot(e.clientX - sizeDrag.startX, e.clientY - sizeDrag.startY) >= 3;
    if (!sizeFrame) sizeFrame = requestAnimationFrame(paintSizeDrag);
  });

  grip.addEventListener('pointerup', e => {
    if (!sizeDrag || e.pointerId !== sizeDrag.pointerId) return;
    sizeDrag.x = e.clientX;
    sizeDrag.y = e.clientY;
    finishSizeDrag(false);
  });

  grip.addEventListener('pointercancel', () => finishSizeDrag(true));
  grip.addEventListener('lostpointercapture', () => finishSizeDrag(true));
  window.addEventListener('blur', () => finishSizeDrag(true));
  window.addEventListener('resize', () => { panel.classList.remove('is-size-preset'); finishSizeDrag(true); });

  // Register before the panel's Escape-to-close listener.
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && sizeDrag) {
      e.preventDefault();
      e.stopImmediatePropagation();
      finishSizeDrag(true);
    }
  }, true);

  grip.addEventListener('dblclick', () => { setConsoleSize(380, 620); save(); });
  grip.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home'].includes(e.key)) return;
    e.preventDefault();
    if (e.key === 'Home') { setConsoleSize(380, 620); save(); return; }
    const limits = sizeLimits();
    const step = e.shiftKey ? 40 : 10;
    const horizontal = e.key === 'ArrowLeft' || e.key === 'ArrowRight';
    setConsoleSize(
      horizontal ? Math.min(limits.width, panel.offsetWidth + (e.key === 'ArrowRight' ? step : -step)) : cfg.consoleWidth,
      horizontal ? cfg.consoleHeight : Math.min(limits.height, panel.offsetHeight + (e.key === 'ArrowUp' ? step : -step))
    );
    save();
  });

  runAction('theme:applyDashboard');
  return {setConsoleSize};
}

return { mountConsoleSize };
})();

// --- src/core/console/console-shell.js ---
const __m3 = (() => {
// Main settings console shell (#rc-kit shadow DOM), 4-tab navigation, resize controls,
// companion layout coordinator, and clean registration hooks for features.
const { cfg, save, resetConfig } = __m1;
const { log, toast, paintRange } = __m2;
const { registerAction, runAction, runHook } = __m14;
const { initPanelLayout } = __m15;
const { mountConsoleSize } = __m16;

const HUB_VER = "5.0.0";
const CONSOLE_CSS = "/*! tailwindcss v4.3.5 | MIT License | https://tailwindcss.com */\n@layer daisyui.l1.l2.l3{.ui-tooltip{--ui-tt-bg:var(--color-neutral);--ui-tt-off:calc(100% + .5rem);--ui-tt-radius:min(var(--radius-field), .8rem);--ui-tt-overlap:clamp(1px, calc(var(--radius-field) / 8), 2px);--ui-tt-tail:calc(100% + var(--ui-tt-overlap) + .25rem);--ui-tt-tail-off:max(.5rem, var(--ui-tt-radius));display:inline-block;position:relative}.ui-tooltip>.ui-tooltip-content,.ui-tooltip[data-tip]:before{border-radius:var(--radius-field);text-align:center;white-space:normal;max-width:20rem;color:var(--color-neutral-content);opacity:0;background-color:var(--ui-tt-bg);padding-block:.25rem;padding-inline:.5rem;font-size:.875rem;font-weight:400;line-height:1.25;position:absolute}@media (forced-colors:active){.ui-tooltip>.ui-tooltip-content,.ui-tooltip[data-tip]:before{outline-offset:-1px;outline:1px solid}}.ui-tooltip>.ui-tooltip-content,.ui-tooltip[data-tip]:before{pointer-events:none;z-index:2;--tw-content:attr(data-tip);content:var(--tw-content);width:max-content;transform:translateX(var(--ui-tt-trans,-50%)) translateY(var(--ui-tt-pos,.25rem));inset:auto auto var(--ui-tt-off) 50%}.ui-tooltip:after{opacity:0;background-color:var(--ui-tt-bg);position:absolute}@media (forced-colors:active){.ui-tooltip:after{background-color:canvastext}}.ui-tooltip:after{content:\"\";pointer-events:none;--ui-mask-tooltip:url(\"data:image/svg+xml,%3Csvg width='10' height='4' viewBox='0 0 8 4' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M0.500009 1C3.5 1 3.00001 4 5.00001 4C7 4 6.5 1 9.5 1C10 1 10 0.499897 10 0H0C-1.99338e-08 0.5 0 1 0.500009 1Z' fill='black'/%3E%3C/svg%3E%0A\");width:.625rem;height:.25rem;-webkit-mask-position:-1px 0;mask-position:-1px 0;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-image:var(--ui-mask-tooltip);-webkit-mask-image:var(--ui-mask-tooltip);mask-image:var(--ui-mask-tooltip);transform:translateX(var(--ui-tt-trans,-50%)) translateY(var(--ui-tt-pos,.25rem));inset:auto auto var(--ui-tt-tail) 50%;display:block}@media (prefers-reduced-motion:no-preference){.ui-tooltip>.ui-tooltip-content,.ui-tooltip[data-tip]:before,.ui-tooltip:after{transition:opacity .2s cubic-bezier(.4,0,.2,1) 75ms,transform .2s cubic-bezier(.4,0,.2,1) 75ms}}:is(.ui-tooltip:is([data-tip]:not([data-tip=\"\"]),:has(.ui-tooltip-content:not(:empty))).ui-tooltip-open,.ui-tooltip:is([data-tip]:not([data-tip=\"\"]),:has(.ui-tooltip-content:not(:empty))):hover,.ui-tooltip:is([data-tip]:not([data-tip=\"\"]),:has(.ui-tooltip-content:not(:empty))):has(:focus-visible))>.ui-tooltip-content,:is(.ui-tooltip:is([data-tip]:not([data-tip=\"\"]),:has(.ui-tooltip-content:not(:empty))).ui-tooltip-open,.ui-tooltip:is([data-tip]:not([data-tip=\"\"]),:has(.ui-tooltip-content:not(:empty))):hover,.ui-tooltip:is([data-tip]:not([data-tip=\"\"]),:has(.ui-tooltip-content:not(:empty))):has(:focus-visible))[data-tip]:before,:is(.ui-tooltip:is([data-tip]:not([data-tip=\"\"]),:has(.ui-tooltip-content:not(:empty))).ui-tooltip-open,.ui-tooltip:is([data-tip]:not([data-tip=\"\"]),:has(.ui-tooltip-content:not(:empty))):hover,.ui-tooltip:is([data-tip]:not([data-tip=\"\"]),:has(.ui-tooltip-content:not(:empty))):has(:focus-visible)):after{opacity:1;--ui-tt-pos:0rem}@media (prefers-reduced-motion:no-preference){:is(.ui-tooltip:is([data-tip]:not([data-tip=\"\"]),:has(.ui-tooltip-content:not(:empty))).ui-tooltip-open,.ui-tooltip:is([data-tip]:not([data-tip=\"\"]),:has(.ui-tooltip-content:not(:empty))):hover,.ui-tooltip:is([data-tip]:not([data-tip=\"\"]),:has(.ui-tooltip-content:not(:empty))):has(:focus-visible))>.ui-tooltip-content,:is(.ui-tooltip:is([data-tip]:not([data-tip=\"\"]),:has(.ui-tooltip-content:not(:empty))).ui-tooltip-open,.ui-tooltip:is([data-tip]:not([data-tip=\"\"]),:has(.ui-tooltip-content:not(:empty))):hover,.ui-tooltip:is([data-tip]:not([data-tip=\"\"]),:has(.ui-tooltip-content:not(:empty))):has(:focus-visible))[data-tip]:before,:is(.ui-tooltip:is([data-tip]:not([data-tip=\"\"]),:has(.ui-tooltip-content:not(:empty))).ui-tooltip-open,.ui-tooltip:is([data-tip]:not([data-tip=\"\"]),:has(.ui-tooltip-content:not(:empty))):hover,.ui-tooltip:is([data-tip]:not([data-tip=\"\"]),:has(.ui-tooltip-content:not(:empty))):has(:focus-visible)):after{transition:opacity .2s cubic-bezier(.4,0,.2,1),transform .2s cubic-bezier(.4,0,.2,1)}}:where(.ui-btn){width:unset}.ui-btn{--ui-size:calc(var(--size-field,.25rem) * 10);--ui-btn-p:1rem;--ui-btn-fg:var(--color-base-content);cursor:pointer;text-align:center;vertical-align:middle;outline-offset:2px;webkit-user-select:none;-webkit-user-select:none;user-select:none;border-width:var(--border);touch-action:manipulation;--ui-btn-bg:var(--ui-btn-color,var(--color-base-200));--ui-btn-border:var(--ui-btn-color,var(--color-base-200));border-start-start-radius:var(--ui-join-ss,var(--radius-field));border-start-end-radius:var(--ui-join-se,var(--radius-field));border-end-end-radius:var(--ui-join-ee,var(--radius-field));border-end-start-radius:var(--ui-join-es,var(--radius-field));flex-wrap:nowrap;flex-shrink:0;justify-content:center;align-items:center;gap:.375rem;font-weight:600;transition-property:color,background-color,border-color,box-shadow,transform;transition-duration:.2s;transition-timing-function:cubic-bezier(0,0,.2,1);display:inline-flex}@supports (color:color-mix(in lab, red, red)){.ui-btn{--ui-btn-border:color-mix(in oklab, var(--ui-btn-color,var(--color-base-200)), #000 calc(var(--depth) * 5%))}}.ui-btn{--ui-btn-soft-bg:initial;--ui-btn-shadow:0 3px 2px -2px var(--ui-btn-bg), 0 4px 3px -2px var(--ui-btn-bg)}@supports (color:color-mix(in lab, red, red)){.ui-btn{--ui-btn-shadow:0 3px 2px -2px color-mix(in oklab, var(--ui-btn-bg) calc(var(--depth) * 30%), #0000), 0 4px 3px -2px color-mix(in oklab, var(--ui-btn-bg) calc(var(--depth) * 30%), #0000)}}.ui-btn{--ui-btn-inset:0 .5px 0 .5px oklch(100% 0 0 / calc(var(--depth) * 6%));height:var(--ui-size);padding-inline:var(--ui-btn-p);font-size:var(--ui-fontsize,.875rem);background-color:var(--ui-btn-bg);color:var(--ui-btn-fg);border-color:var(--ui-btn-border);border-style:var(--ui-btn-border-style,solid);outline-color:var(--ui-btn-color,var(--color-base-content));--tw-prose-links:var(--ui-btn-fg);background-image:none, var(--ui-fx-noise);background-size:auto, calc(var(--noise,0) * 100%);text-shadow:0 .5px oklch(100% 0 0 / calc(var(--depth) * .15));box-shadow:var(--ui-btn-inset) inset, var(--ui-btn-shadow)}.ui-btn:is([type=checkbox],[type=radio]){appearance:none}.ui-btn:is([type=checkbox],[type=radio])[aria-label]:after{--tw-content:attr(aria-label);content:var(--tw-content)}.ui-btn:where(:checked:not(.ui-filter [type=radio].ui-btn)){--ui-btn-color:var(--color-primary);--ui-btn-fg:var(--color-primary-content)}.ui-input{appearance:none;background-color:var(--color-base-100);vertical-align:middle;white-space:nowrap;--ui-size:calc(var(--size-field,.25rem) * var(--ui-in-size-mul,10));--ui-input-color:var(--color-base-content);flex-shrink:1;align-items:center;gap:.5rem;padding-inline:.75rem;display:inline-flex;position:relative}@supports (color:color-mix(in lab, red, red)){.ui-input{--ui-input-color:color-mix(in oklab, var(--color-base-content) 20%, #0000)}}.ui-input{cursor:text;width:clamp(3rem,20rem,100%);height:var(--ui-size);font-size:max(var(--ui-font-size,0rem), var(--ui-font-size-min,.875rem));touch-action:manipulation;border:var(--border) solid var(--ui-input-color,#0000);box-shadow:0 1px var(--ui-input-color) inset, 0 -1px oklch(100% 0 0 / calc(var(--depth) * .1)) inset;border-start-start-radius:var(--ui-join-ss,var(--radius-field));border-start-end-radius:var(--ui-join-se,var(--radius-field));border-end-end-radius:var(--ui-join-ee,var(--radius-field));border-end-start-radius:var(--ui-join-es,var(--radius-field))}@supports (color:color-mix(in lab, red, red)){.ui-input{box-shadow:0 1px color-mix(in oklab, var(--ui-input-color) calc(var(--depth) * 10%), #0000) inset, 0 -1px oklch(100% 0 0 / calc(var(--depth) * .1)) inset}}.ui-input input{appearance:none;background-color:#0000;border:none;width:100%;height:100%}.ui-input input::placeholder{color:var(--color-base-content);opacity:.5}.ui-input input:focus,.ui-input input:focus-within{--tw-outline-style:none;outline-style:none}@media (forced-colors:active){.ui-input input:focus,.ui-input input:focus-within{outline-offset:2px;outline:2px solid #0000}}.ui-input input::-webkit-calendar-picker-indicator{inset-inline-end:-.15em}.ui-input::-webkit-inner-spin-button{margin-inline-end:-10px}.ui-input::-webkit-calendar-picker-indicator{inset-inline-end:.75em}input.ui-input,.ui-input input{text-align:start;display:inline-flex;position:relative}:is(input.ui-input,.ui-input input)[type=url],:is(input.ui-input,.ui-input input)[type=tel],:is(input.ui-input,.ui-input input)[type=email],:is(input.ui-input,.ui-input input)[type=number]{direction:ltr}:is(input.ui-input,.ui-input input)::-webkit-datetime-edit{min-height:100%;text-align:inherit;align-items:center;display:grid}:is(input.ui-input,.ui-input input)::-webkit-date-and-time-value{min-height:100%;text-align:inherit;align-items:center;display:grid}:is(input.ui-input,.ui-input input)::-webkit-inner-spin-button{margin-block:calc(.25rem * var(--ui-spin-my,-3))}:is(input.ui-input,.ui-input input)::-webkit-calendar-picker-indicator{cursor:pointer;width:1em;height:1em;position:absolute}:is(input.ui-input,.ui-input input)::-webkit-color-swatch-wrapper{padding-block:.25rem}.ui-input:focus,.ui-input:focus-within{--ui-input-color:var(--color-base-content);box-shadow:0 1px var(--ui-input-color)}@supports (color:color-mix(in lab, red, red)){.ui-input:focus,.ui-input:focus-within{box-shadow:0 1px color-mix(in oklab, var(--ui-input-color) calc(var(--depth) * 10%), #0000)}}.ui-input:focus,.ui-input:focus-within{outline:2px solid var(--ui-input-color);outline-offset:2px}@media (pointer:coarse){@supports (-webkit-touch-callout:none){.ui-input:focus,.ui-input:focus-within{--ui-font-size:1rem}}}.ui-select{appearance:none;background-color:var(--color-base-100);vertical-align:middle;--ui-size:calc(var(--size-field,.25rem) * var(--ui-sl-size-mul,10));--ui-input-color:var(--color-base-content);flex-shrink:1;align-items:center;gap:.375rem;padding-inline:.75rem 1.75rem;display:inline-flex;position:relative}@supports (color:color-mix(in lab, red, red)){.ui-select{--ui-input-color:color-mix(in oklab, var(--color-base-content) 20%, #0000)}}.ui-select{width:clamp(3rem,20rem,100%);height:var(--ui-size);font-size:max(var(--ui-font-size,0rem), var(--ui-font-size-min,.875rem));touch-action:manipulation;white-space:nowrap;text-overflow:ellipsis;border:var(--border) solid var(--ui-input-color,#0000);box-shadow:0 1px var(--ui-input-color) inset, 0 -1px oklch(100% 0 0 / calc(var(--depth) * .1)) inset;background-image:linear-gradient(45deg,#0000 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,#0000 50%);background-position:calc(100% - 20px) calc(1px + 50%),calc(100% - 16.1px) calc(1px + 50%);background-repeat:no-repeat;background-size:4px 4px,4px 4px;border-start-start-radius:var(--ui-join-ss,var(--radius-field));border-start-end-radius:var(--ui-join-se,var(--radius-field));border-end-end-radius:var(--ui-join-ee,var(--radius-field));border-end-start-radius:var(--ui-join-es,var(--radius-field));overflow:hidden}@supports (color:color-mix(in lab, red, red)){.ui-select{box-shadow:0 1px color-mix(in oklab, var(--ui-input-color) calc(var(--depth) * 10%), #0000) inset, 0 -1px oklch(100% 0 0 / calc(var(--depth) * .1)) inset}}[dir=rtl] .ui-select{background-position:12px calc(1px + 50%),16px calc(1px + 50%)}.ui-select[multiple]{background-image:none;height:auto;padding-block:.75rem;padding-inline-end:.75rem;overflow:auto}.ui-select select{appearance:none;width:calc(100% + 2.75rem);height:calc(100% - calc(var(--border) * 2));background:inherit;border-radius:inherit;border-style:none;align-items:center;margin-inline:-.75rem -1.75rem;padding-inline:.75rem 1.75rem}.ui-select select::placeholder{color:var(--color-base-content);opacity:.5}.ui-select select:focus,.ui-select select:focus-within{--tw-outline-style:none;outline-style:none}@media (forced-colors:active){.ui-select select:focus,.ui-select select:focus-within{outline-offset:2px;outline:2px solid #0000}}.ui-select select:not(:last-child){background-image:none;margin-inline-end:-1.375rem}:is(.ui-select:focus,.ui-select:focus-within,.ui-select:open){--ui-input-color:var(--color-base-content);box-shadow:0 1px var(--ui-input-color)}@supports (color:color-mix(in lab, red, red)){:is(.ui-select:focus,.ui-select:focus-within,.ui-select:open){box-shadow:0 1px color-mix(in oklab, var(--ui-input-color) calc(var(--depth) * 10%), #0000)}}:is(.ui-select:focus,.ui-select:focus-within,.ui-select:open){outline:2px solid var(--ui-input-color);outline-offset:2px}.ui-select:open{background-image:linear-gradient(135deg,#0000 50%,currentColor 50%),linear-gradient(45deg,currentColor 50%,#0000 50%)}@supports (appearance:base-select){:is(.ui-select,.ui-select select){appearance:base-select}:is(.ui-select,.ui-select select)::picker(select){appearance:base-select}}:is(.ui-select,.ui-select select)::picker(select){color:inherit;border:var(--border) solid var(--color-base-200);border-radius:var(--radius-box);background-color:inherit;max-height:min(24rem,70dvh);box-shadow:0 2px calc(var(--depth) * 3px) -2px oklch(0% 0 0/.2);box-shadow:0 20px 25px -5px rgb(0 0 0/calc(var(--depth) * .1)), 0 8px 10px -6px rgb(0 0 0/calc(var(--depth) * .1));margin-block:.5rem;margin-inline:.5rem;padding:.5rem;translate:-.5rem}:is(.ui-select,.ui-select select)::picker-icon{display:none}@media (forced-colors:active){:is(.ui-select,.ui-select select)::picker-icon{display:block}}:is(.ui-select,.ui-select select) selectedcontent{text-overflow:ellipsis;white-space:nowrap;width:100%;overflow:hidden}:is(.ui-select,.ui-select select) optgroup{padding-top:.5em}:is(.ui-select,.ui-select select) optgroup option:first-child{margin-top:.5em}:is(.ui-select,.ui-select select) option{border-radius:var(--radius-field);padding-block:.375rem;padding-inline:calc(.25rem * var(--ui-option-px,3));white-space:normal;transition-property:color,background-color;transition-duration:.2s;transition-timing-function:cubic-bezier(0,0,.2,1)}:is(.ui-select,.ui-select select) option:not(:disabled):hover,:is(.ui-select,.ui-select select) option:not(:disabled):focus-visible{cursor:pointer;background-color:var(--color-base-content)}@supports (color:color-mix(in lab, red, red)){:is(.ui-select,.ui-select select) option:not(:disabled):hover,:is(.ui-select,.ui-select select) option:not(:disabled):focus-visible{background-color:color-mix(in oklab, var(--color-base-content) 10%, transparent)}}:is(.ui-select,.ui-select select) option:not(:disabled):hover,:is(.ui-select,.ui-select select) option:not(:disabled):focus-visible{--tw-outline-style:none;outline-style:none}@media (forced-colors:active){:is(.ui-select,.ui-select select) option:not(:disabled):hover,:is(.ui-select,.ui-select select) option:not(:disabled):focus-visible{outline-offset:2px;outline:2px solid #0000}}:is(.ui-select,.ui-select select) option:not(:disabled):active{background-color:var(--color-neutral);color:var(--color-neutral-content);box-shadow:0 2px calc(var(--depth) * 3px) -2px var(--color-neutral)}[dir=rtl] .ui-select::picker(select){translate:.5rem}[dir=rtl] .ui-select select::picker(select){translate:.5rem}.ui-btn-ghost{--ui-btn-bg:#0000;color:var(--ui-btn-rest-fg,var(--ui-btn-color,var(--color-base-content,currentColor)));--ui-btn-border:#0000;--ui-btn-inset:0 0 0 0 oklch(0% 0 0/0);--ui-btn-shadow:0 0 0 0 oklch(0% 0 0/0);background-image:none}}.prose :where(a.ui-btn:not(.ui-btn-link)):not(:where([class~=not-prose],[class~=not-prose] *)){text-decoration-line:none}@layer daisyui.l1{@media (hover:hover){.ui-btn:hover{--ui-btn-bg:var(--ui-btn-color,var(--color-base-200))}@supports (color:color-mix(in lab, red, red)){.ui-btn:hover{--ui-btn-bg:color-mix(in oklab, var(--ui-btn-color,var(--color-base-200)), #000 7%)}}.ui-btn:hover{color:var(--ui-btn-fg);--ui-btn-border:var(--ui-btn-bg)}@supports (color:color-mix(in lab, red, red)){.ui-btn:hover{--ui-btn-border:color-mix(in oklab, var(--ui-btn-bg), #000 calc(var(--depth) * 5%))}}.ui-btn:hover{--ui-btn-border-style:solid;--ui-btn-inset:0 .5px 0 .5px oklch(100% 0 0 / calc(var(--depth) * 6%));--ui-btn-shadow:0 3px 2px -2px var(--ui-btn-bg), 0 4px 3px -2px var(--ui-btn-bg)}@supports (color:color-mix(in lab, red, red)){.ui-btn:hover{--ui-btn-shadow:0 3px 2px -2px color-mix(in oklab, var(--ui-btn-bg) calc(var(--depth) * 30%), #0000), 0 4px 3px -2px color-mix(in oklab, var(--ui-btn-bg) calc(var(--depth) * 30%), #0000)}}}.ui-btn:active:not(.ui-btn-active,[aria-pressed=true],[aria-checked=true],[aria-current]:not([aria-current=false],[aria-current=\"\"])){--ui-btn-bg:var(--ui-btn-color,var(--color-base-200));translate:0 .5px}@supports (color:color-mix(in lab, red, red)){.ui-btn:active:not(.ui-btn-active,[aria-pressed=true],[aria-checked=true],[aria-current]:not([aria-current=false],[aria-current=\"\"])){--ui-btn-bg:color-mix(in oklab, var(--ui-btn-color,var(--color-base-200)), #000 5%)}}.ui-btn:active:not(.ui-btn-active,[aria-pressed=true],[aria-checked=true],[aria-current]:not([aria-current=false],[aria-current=\"\"])){color:var(--ui-btn-fg,var(--color-base-content));--ui-btn-border:var(--ui-btn-color,var(--color-base-200))}@supports (color:color-mix(in lab, red, red)){.ui-btn:active:not(.ui-btn-active,[aria-pressed=true],[aria-checked=true],[aria-current]:not([aria-current=false],[aria-current=\"\"])){--ui-btn-border:color-mix(in oklab, var(--ui-btn-color,var(--color-base-200)), #000 7%)}}.ui-btn:active:not(.ui-btn-active,[aria-pressed=true],[aria-checked=true],[aria-current]:not([aria-current=false],[aria-current=\"\"])){--ui-btn-border-style:solid;--ui-btn-inset:0 0 0 0 oklch(0% 0 0/0);--ui-btn-shadow:0 0 0 0 oklch(0% 0 0/0)}.ui-btn:where(:checked:not(.ui-filter [type=radio].ui-btn),:not([type=radio],[type=checkbox]):focus-visible){--ui-btn-bg:var(--ui-btn-color,var(--color-base-200));color:var(--ui-btn-fg,var(--color-base-content));--ui-btn-border:var(--ui-btn-bg)}@supports (color:color-mix(in lab, red, red)){.ui-btn:where(:checked:not(.ui-filter [type=radio].ui-btn),:not([type=radio],[type=checkbox]):focus-visible){--ui-btn-border:color-mix(in oklab, var(--ui-btn-bg), #000 calc(var(--depth) * 5%))}}.ui-btn:where(:checked:not(.ui-filter [type=radio].ui-btn),:not([type=radio],[type=checkbox]):focus-visible){--ui-btn-border-style:solid;--ui-btn-inset:0 .5px 0 .5px oklch(100% 0 0 / calc(var(--depth) * 6%));--ui-btn-shadow:0 3px 2px -2px var(--ui-btn-bg), 0 4px 3px -2px var(--ui-btn-bg)}@supports (color:color-mix(in lab, red, red)){.ui-btn:where(:checked:not(.ui-filter [type=radio].ui-btn),:not([type=radio],[type=checkbox]):focus-visible){--ui-btn-shadow:0 3px 2px -2px color-mix(in oklab, var(--ui-btn-bg) calc(var(--depth) * 30%), #0000), 0 4px 3px -2px color-mix(in oklab, var(--ui-btn-bg) calc(var(--depth) * 30%), #0000)}}.ui-btn:where(:checked:not(.ui-filter [type=radio].ui-btn),:not([type=radio],[type=checkbox]):focus-visible){isolation:isolate}.ui-btn:focus-visible,.ui-btn:has(:focus-visible){isolation:isolate;outline-width:2px;outline-style:solid}}@layer daisyui.l1.l2{.ui-btn:is([aria-pressed=true],[aria-checked=true],[aria-current]:not([aria-current=false],[aria-current=\"\"])){--ui-btn-bg:var(--ui-btn-color,var(--color-base-200))}@supports (color:color-mix(in lab, red, red)){.ui-btn:is([aria-pressed=true],[aria-checked=true],[aria-current]:not([aria-current=false],[aria-current=\"\"])){--ui-btn-bg:color-mix(in oklab, var(--ui-btn-color,var(--color-base-200)), #000 5%)}}.ui-btn:is([aria-pressed=true],[aria-checked=true],[aria-current]:not([aria-current=false],[aria-current=\"\"])){color:var(--ui-btn-fg,var(--color-base-content));--ui-btn-border:var(--ui-btn-color,var(--color-base-200))}@supports (color:color-mix(in lab, red, red)){.ui-btn:is([aria-pressed=true],[aria-checked=true],[aria-current]:not([aria-current=false],[aria-current=\"\"])){--ui-btn-border:color-mix(in oklab, var(--ui-btn-color,var(--color-base-200)), #000 7%)}}.ui-btn:is([aria-pressed=true],[aria-checked=true],[aria-current]:not([aria-current=false],[aria-current=\"\"])){--ui-btn-border-style:solid;--ui-btn-inset:0 0 0 0 oklch(0% 0 0/0);--ui-btn-shadow:0 0 0 0 oklch(0% 0 0/0);isolation:isolate}.ui-input:has(>input[disabled]),.ui-input:is(:disabled,[disabled]),fieldset:disabled .ui-input{cursor:not-allowed;border-color:var(--color-base-200);background-color:var(--color-base-200)}:is(.ui-input:has(>input[disabled]),.ui-input:is(:disabled,[disabled]),fieldset:disabled .ui-input):is(input),:is(.ui-input:has(>input[disabled]),.ui-input:is(:disabled,[disabled]),fieldset:disabled .ui-input) :is(input){color:var(--color-base-content)}@supports (color:color-mix(in lab, red, red)){:is(.ui-input:has(>input[disabled]),.ui-input:is(:disabled,[disabled]),fieldset:disabled .ui-input):is(input),:is(.ui-input:has(>input[disabled]),.ui-input:is(:disabled,[disabled]),fieldset:disabled .ui-input) :is(input){color:color-mix(in oklab, var(--color-base-content) 40%, transparent)}}.ui-input:has(>input[disabled]),.ui-input:is(:disabled,[disabled]),fieldset:disabled .ui-input{box-shadow:none}:is(.ui-input:has(>input[disabled]),.ui-input:is(:disabled,[disabled]),fieldset:disabled .ui-input)::placeholder,:is(.ui-input:has(>input[disabled]),.ui-input:is(:disabled,[disabled]),fieldset:disabled .ui-input) ::placeholder{color:var(--color-base-content);opacity:.2}.ui-input:has(>input[disabled])>input[disabled]{cursor:not-allowed}.ui-select:has(>select[disabled]),.ui-select:is(:disabled,[disabled]),fieldset:disabled .ui-select{cursor:not-allowed;border-color:var(--color-base-200);background-color:var(--color-base-200)}:is(.ui-select:has(>select[disabled]),.ui-select:is(:disabled,[disabled]),fieldset:disabled .ui-select):is(select),:is(.ui-select:has(>select[disabled]),.ui-select:is(:disabled,[disabled]),fieldset:disabled .ui-select) :is(select){color:var(--color-base-content)}@supports (color:color-mix(in lab, red, red)){:is(.ui-select:has(>select[disabled]),.ui-select:is(:disabled,[disabled]),fieldset:disabled .ui-select):is(select),:is(.ui-select:has(>select[disabled]),.ui-select:is(:disabled,[disabled]),fieldset:disabled .ui-select) :is(select){color:color-mix(in oklab, var(--color-base-content) 40%, transparent)}}.ui-select:has(>select[disabled]),.ui-select:is(:disabled,[disabled]),fieldset:disabled .ui-select{box-shadow:none}:is(.ui-select:has(>select[disabled]),.ui-select:is(:disabled,[disabled]),fieldset:disabled .ui-select)::placeholder,:is(.ui-select:has(>select[disabled]),.ui-select:is(:disabled,[disabled]),fieldset:disabled .ui-select) ::placeholder{color:var(--color-base-content);opacity:.2}.ui-select:has(>select[disabled])>select[disabled]{cursor:not-allowed}.ui-select-sm{--ui-sl-size-mul:8;--ui-font-size-min:.75rem;--ui-option-px:2.5}.ui-floating-label:has(.ui-select-sm){--ui-top-mul:4;--ui-font-size:.75rem}.ui-btn-sm{--ui-fontsize:.75rem;--ui-btn-p:.75rem;--ui-size:calc(var(--size-field,.25rem) * 8)}}@layer daisyui{.ui-btn:is(.ui-btn-disabled,:disabled,[disabled],[aria-disabled=true]){pointer-events:none;color:var(--color-base-content)}@supports (color:color-mix(in lab, red, red)){.ui-btn:is(.ui-btn-disabled,:disabled,[disabled],[aria-disabled=true]){color:color-mix(in oklch, var(--color-base-content) 20%, #0000)}}.ui-btn:is(.ui-btn-disabled,:disabled,[disabled],[aria-disabled=true]){--ui-btn-bg:#0000;--ui-btn-border:#0000;--ui-btn-inset:0 0 0 0 oklch(0% 0 0/0);--ui-btn-shadow:0 0 0 0 oklch(0% 0 0/0);background-image:none}.ui-btn:is(.ui-btn-disabled,:disabled,[disabled],[aria-disabled=true]):not(.ui-btn-link,.ui-btn-ghost){background-color:var(--color-base-content)}@supports (color:color-mix(in lab, red, red)){.ui-btn:is(.ui-btn-disabled,:disabled,[disabled],[aria-disabled=true]):not(.ui-btn-link,.ui-btn-ghost){background-color:color-mix(in oklab, var(--color-base-content) 10%, transparent)}}@media (forced-colors:active){.ui-btn:is(.ui-btn-disabled,:disabled,[disabled],[aria-disabled=true]){color:graytext;border-color:graytext}}}:is(.ui-input[type=url],.ui-input[type=tel],.ui-input[type=email],.ui-input[type=number]):dir(rtl){border-start-start-radius:var(--ui-join-se,var(--radius-field));border-start-end-radius:var(--ui-join-ss,var(--radius-field));border-end-end-radius:var(--ui-join-es,var(--radius-field));border-end-start-radius:var(--ui-join-ee,var(--radius-field))}:root,:host{--font-body:\"Segoe UI\", system-ui, sans-serif;--space-3xs:2px;--space-2xs:4px;--space-xs:8px;--space-sm:12px;--space-md:16px;--space-lg:24px;--space-xl:32px;--space-2xl:40px;--rc-shadow:0 12px 32px #0003, 0 2px 6px #0002;--rc-shadow-small:0 3px 10px #0002;--rc-radius:8px;--ai-bg:#20212a;--ai-surface:#292b36;--ai-fg:#f3f4f6;--ai-rule:#636674;--ai-accent:#a5b4fc;--ai-secondary:#c4b5fd;--ai-muted:#b9becb}html,body{overflow-x:clip}.w,.w :is(button,input,select,textarea,kbd){font-family:var(--font-body)}.w :is(h1,h2,h3,h4){overflow-wrap:break-word;text-wrap:balance;min-width:0}.w :is(button,input,select):disabled{opacity:.55;cursor:not-allowed}.w button:active{filter:brightness(.92)}@media (prefers-reduced-motion:reduce){.w *{animation:none!important}.w :not(#ai-panel),.w :before,.w :after{transition:none!important}}.w #rc-music-toggle{pointer-events:auto;background:var(--bg);width:44px;height:44px;min-height:44px;color:var(--fg);border:1px solid var(--line);box-shadow:var(--rc-shadow-small);border-radius:6px;padding:8px;position:fixed}.w #rc-music-toggle svg,.w .music-heading svg{flex-shrink:0;width:24px;height:24px}.w .music-settings{box-sizing:border-box;overscroll-behavior:contain;pointer-events:auto;background:var(--bg);width:min(340px,100dvw - 24px);max-height:calc(100dvh - 24px);color:var(--fg);border:1px solid var(--line);border-radius:var(--rc-radius);box-shadow:var(--rc-shadow-small);font:14px/1.5 var(--font-body);margin:0;padding:16px;position:fixed;inset:auto;overflow:auto}.w .music-heading{border-bottom:1px solid var(--line);align-items:center;gap:12px;margin:-16px -16px 16px;padding:12px 16px;display:flex}.w .music-heading h2{flex:1;margin:0;font-size:18px;font-weight:600}.w .music-heading button{width:44px;min-height:44px;padding:0;font-size:24px}.w #rc-music-load.ui-btn{background:var(--acc);color:var(--bg);border-color:#0000}.w #rc-music-load.ui-btn:hover{background:var(--acc)}@supports (color:color-mix(in lab, red, red)){.w #rc-music-load.ui-btn:hover{background:color-mix(in srgb,var(--acc) 90%,var(--fg))}}.w #rc-music-stop.ui-btn{background:var(--secondary)}@supports (color:color-mix(in lab, red, red)){.w #rc-music-stop.ui-btn{background:color-mix(in srgb,var(--secondary) 5%,var(--bg))}}.w #rc-music-stop.ui-btn{border-color:var(--line);color:var(--mut);font-weight:500}.w #rc-music-stop.ui-btn:hover{background:var(--secondary)}@supports (color:color-mix(in lab, red, red)){.w #rc-music-stop.ui-btn:hover{background:color-mix(in srgb,var(--secondary) 11%,var(--bg))}}.w #rc-music-stop.ui-btn:hover{border-color:var(--line);color:var(--fg)}.w #rc-command-toggle{pointer-events:auto;background:var(--bg);width:44px;height:44px;min-height:44px;color:var(--fg);border:1px solid var(--line);box-shadow:var(--rc-shadow-small);border-radius:6px;padding:8px;position:fixed}.w #rc-command-toggle svg{flex-shrink:0;width:24px;height:24px}:root,:host{--font-command-mono:ui-monospace, \"Cascadia Mono\", \"Cascadia Code\", \"JetBrains Mono\", \"Fira Code\", Consolas, monospace;--color-command-bg:#0c1017;--color-command-chrome:#131923;--color-command-surface:#161d29;--color-command-fg:#e2e8f0;--color-command-muted:#7d8da6;--color-command-line:#243044;--color-command-accent:#7dd3fc;--color-command-ok:#4ade80;--color-command-warn:#fbbf24;--color-command-violet:#c4b5fd;--color-command-error:#f87171}.w .rc-command-panel{box-sizing:border-box;background:var(--color-command-bg);width:min(340px,100dvw - 24px);height:500px;max-height:calc(100dvh - 24px);color:var(--color-command-fg);border:1px solid var(--color-command-line);border-radius:var(--rc-radius);font:12.5px/1.55 var(--font-command-mono);pointer-events:auto;color-scheme:dark;margin:0;padding:0;position:fixed;inset:auto;overflow:hidden;box-shadow:0 16px 38px #00000080,0 2px 8px #00000059}.w .rc-command-panel:popover-open{flex-direction:column;display:flex}.w .rc-command-panel *{font-family:var(--font-command-mono)}@keyframes rc-sh-rainbow{0%{background-position:0 0}to{background-position:200px 200px}}@keyframes rc-sh-rainbow-bg{0%{background-position:0 0,0 0}to{background-position:0 0,200px 200px}}.w[data-rainbow=on]{--fg:#f8fafc;--mut:#d8e2f2;--line:#ffffff2e;--surface:#0a0e167a;--chip:#0f172a8f;--bg:#0a0e168f}.w[data-rainbow=on] :is(.panel,.rc-command-panel,.music-settings){background-image:linear-gradient(#0a0e168a,#0a0e16ad),var(--rc-rainbow-grad,linear-gradient(135deg,#ff0040,#ff8c00,#ffe600,#00e676,#00b0ff,#7c4dff,#f0a,#ff0040,#ff8c00,#ffe600,#00e676,#00b0ff,#7c4dff,#f0a,#ff0040));animation:rc-sh-rainbow-bg var(--rc-rainbow-speed,1.7s) linear infinite;background-repeat:no-repeat,repeat;background-size:100% 100%,400px 400px}.w[data-rainbow=on] :is(.rc-command-heading,.rc-command-search,.rc-command-suggestions){background:#0a0e1685}.w[data-rainbow=on] .rc-command-help{background:#080c12ad}.w[data-rainbow=on] :is(.rc-command-banner,.rc-cmd-help-card,.rc-cmd-man,.rc-cmd-status-card,.rc-cmd-ls-grid,.rc-command-theme-choice){background:#0c10189e}.w[data-rainbow=on] .ft{background:#0a0e1694}.w[data-rainbow=on] .rc-command-panel:before{content:\"\";z-index:5;pointer-events:none;background-image:var(--rc-rainbow-grad,linear-gradient(135deg,#ff0040,#ff8c00,#ffe600,#00e676,#00b0ff,#7c4dff,#f0a,#ff0040,#ff8c00,#ffe600,#00e676,#00b0ff,#7c4dff,#f0a,#ff0040));height:2px;animation:rc-sh-rainbow var(--rc-rainbow-speed,1.7s) linear infinite;background-repeat:repeat;background-size:400px 400px;position:absolute;top:0;left:0;right:0}.w[data-rainbow=on] :is(.fab,.btn-primary,.rc-term-dot){background-image:var(--rc-rainbow-grad,linear-gradient(135deg,#ff0040,#ff8c00,#ffe600,#00e676,#00b0ff,#7c4dff,#f0a,#ff0040,#ff8c00,#ffe600,#00e676,#00b0ff,#7c4dff,#f0a,#ff0040));animation:rc-sh-rainbow var(--rc-rainbow-speed,1.7s) linear infinite;background-repeat:repeat;background-size:400px 400px}.w[data-rainbow=on][data-rainbow-scope=hyper] .rc-command-panel{border-color:#7dd3fc;box-shadow:0 0 0 1px #7dd3fc59,0 0 24px #a855f752,0 16px 38px #0000008c}.w[data-rainbow=on][data-rainbow-scope=hyper] .panel{box-shadow:0 0 0 1px #7dd3fc59,0 0 24px #ec489947,var(--rc-shadow);border-color:#7dd3fc}.w .rc-rainbow-preview{border:1px solid var(--color-command-line);height:10px;animation:rc-sh-rainbow var(--rc-rainbow-speed,1.7s) linear infinite;background-repeat:repeat;background-size:400px 400px;border-radius:3px;margin-top:8px}.w .rc-command-heading{background:var(--color-command-chrome);border-bottom:1px solid var(--color-command-line);flex:none;align-items:center;gap:6px;min-height:38px;padding:4px 8px 4px 10px;display:flex}.w .rc-term-dot{background:var(--color-command-ok);border-radius:50%;flex:none;width:8px;height:8px;box-shadow:0 0 0 2px #4ade8029}.w .rc-command-panel[data-exit=error] .rc-term-dot{background:var(--color-command-error);box-shadow:0 0 0 2px #f871712e}.w .rc-terminal-icon{color:var(--color-command-muted);flex:none;display:flex}.w .rc-terminal-icon svg{width:15px;height:15px}.w .rc-command-heading h2{font:600 12.5px/1.2 var(--font-command-mono);letter-spacing:.01em;color:var(--color-command-fg);flex:none;margin:0}.w .rc-command-cwd{text-overflow:ellipsis;white-space:nowrap;min-width:0;color:var(--color-command-violet);font:500 11px/1.35 var(--font-command-mono);background:#c4b5fd1a;border:1px solid #c4b5fd38;border-radius:4px;padding:1px 6px;overflow:hidden}.w .rc-command-spacer{flex:1;min-width:4px}.w .rc-command-kicker{background:var(--color-command-surface);border:1px solid var(--color-command-line);color:var(--color-command-muted);font:500 10px/1.35 var(--font-command-mono);border-radius:4px;flex:none;padding:1px 5px}.w .rc-command-heading .ui-btn{width:30px;height:30px;min-height:30px;color:var(--color-command-muted);box-shadow:none;font:400 18px/1 var(--font-command-mono);background:0 0;border:0;border-radius:5px;flex:none;padding:0}.w .rc-command-heading .ui-btn:hover{background:var(--color-command-surface);color:var(--color-command-fg)}.w .rc-command-body{flex-direction:column;flex:1;min-width:0;min-height:0;padding:0;display:flex}.w .rc-command-history{overscroll-behavior:contain;cursor:text;scrollbar-width:thin;scrollbar-color:var(--color-command-line) var(--color-command-bg);flex:1;min-height:0;margin:0;padding:12px 14px;list-style:none;overflow:hidden auto}.w .rc-command-history::-webkit-scrollbar{width:6px}.w .rc-command-history::-webkit-scrollbar-track{background:var(--color-command-bg)}.w .rc-command-history::-webkit-scrollbar-thumb{background:var(--color-command-line);border-radius:99px}.w .rc-command-line{color:var(--color-command-fg);font:12.5px/1.55 var(--font-command-mono);white-space:pre-wrap;overflow-wrap:anywhere;margin:0;padding:0}.w .rc-command-line.output{color:#cbd5e1}.w .rc-command-line.output+.rc-command-line.output{margin-top:2px}.w .rc-command-line.command{white-space:normal;word-break:break-word;flex-wrap:wrap;align-items:baseline;gap:0 5px;margin-top:10px;margin-bottom:3px;display:flex}.w .rc-command-line.command:first-child{margin-top:0}.w .rc-echo-prompt{color:var(--color-command-ok);-webkit-user-select:none;user-select:none;font-weight:700}.w .rc-echo-prompt.is-cancel{color:var(--color-command-error)}.w .rc-echo-cwd{color:var(--color-command-violet);font-weight:500}.w .rc-echo-cmd{color:var(--color-command-accent);font-weight:600}.w .rc-echo-args{color:var(--color-command-warn)}.w .rc-echo-cancel{color:var(--color-command-error);font-weight:600}.w .rc-command-line.error{border-left:2px solid var(--color-command-error);color:var(--color-command-error);background:#f871710f;border-radius:0 4px 4px 0;margin-top:2px;margin-bottom:4px;padding:3px 0 3px 8px}.w .rc-command-banner{border-left:2px solid var(--color-command-accent);background:var(--color-command-surface);white-space:normal;border-radius:0 6px 6px 0;margin-bottom:6px;padding:8px 10px}.w .rc-banner-title{color:var(--color-command-fg);align-items:center;gap:6px;margin:0 0 3px;font-size:12.5px;font-weight:600;display:flex}.w .rc-banner-tag{color:var(--color-command-accent);background:#7dd3fc24;border-radius:3px;padding:0 5px;font-size:10.5px;font-weight:600}.w .rc-banner-sub{color:var(--color-command-muted);margin:0;font-size:11.5px;line-height:1.5}.w .rc-banner-sub code{color:var(--color-command-accent);font:inherit}.w .rc-cmd-help-card{background:var(--color-command-surface);border:1px solid var(--color-command-line);box-sizing:border-box;white-space:normal;border-radius:6px;flex-direction:column;gap:8px;min-width:0;margin:4px 0 6px;padding:9px 10px;display:flex}.w .rc-cmd-help-group{flex-direction:column;gap:2px;min-width:0;display:flex}.w .rc-cmd-help-group-title{color:var(--color-command-violet);font:600 10.5px/1.35 var(--font-command-mono);letter-spacing:.04em;text-transform:uppercase;border-bottom:1px solid #243044e6;margin:0 0 2px;padding-bottom:2px}.w .rc-cmd-help-item{box-sizing:border-box;text-align:left;cursor:pointer;background:0 0;border:0;border-radius:4px;flex-direction:column;align-items:stretch;gap:1px;width:100%;min-width:0;padding:4px 6px;display:flex}.w .rc-cmd-help-item:hover{background:#7dd3fc1a}.w .rc-cmd-help-row{flex-wrap:wrap;align-items:baseline;gap:2px 6px;min-width:0;display:flex}.w .rc-cmd-help-name{color:var(--color-command-accent);font-size:12px;font-weight:600;line-height:1.35}.w .rc-cmd-help-usage{color:var(--color-command-warn);overflow-wrap:anywhere;min-width:0;font-size:10.5px;line-height:1.35}.w .rc-cmd-help-desc{color:var(--color-command-muted);overflow-wrap:anywhere;font-size:11px;line-height:1.35}.w .rc-cmd-help-footer{border-top:1px solid var(--color-command-line);color:var(--color-command-muted);overflow-wrap:anywhere;flex-direction:column;gap:4px;padding-top:7px;font-size:10.5px;line-height:1.45;display:flex}.w .rc-cmd-help-footer p{margin:0}.w .rc-cmd-help-footer code{color:var(--color-command-accent);background:#7dd3fc14;border-radius:3px;padding:0 3px}.w .rc-cmd-tip{border:1px dashed var(--color-command-line);color:var(--color-command-muted);white-space:normal;overflow-wrap:anywhere;background:#7dd3fc0d;border-radius:4px;margin:6px 0 0;padding:4px 6px;font-size:10.5px;line-height:1.45}.w .rc-cmd-tip code{color:var(--color-command-accent);background:#7dd3fc1a;border-radius:3px;padding:0 3px}.w .rc-tip-badge{letter-spacing:.04em;color:var(--color-command-accent);background:#7dd3fc24;border-radius:3px;padding:0 4px;font-size:9px;font-weight:700;display:inline-block}.w .rc-cmd-tip.is-secret{color:#e9d5ff;background:#a78bfa14;border-color:#c4b5fd73}.w .rc-cmd-tip.is-secret .rc-tip-badge{color:#fde68a;background:#f59e0b38}.w .rc-cmd-tip.is-secret code{color:#f5d0fe;background:#d946ef29}.w .rc-cmd-man{background:var(--color-command-surface);border:1px solid var(--color-command-line);box-sizing:border-box;white-space:normal;border-radius:6px;flex-direction:column;gap:6px;min-width:0;margin:4px 0 6px;padding:9px 10px;display:flex}.w .rc-man-head{border-bottom:1px solid var(--color-command-line);justify-content:space-between;align-items:center;gap:8px;min-width:0;padding-bottom:5px;display:flex}.w .rc-man-head h3{color:var(--color-command-accent);margin:0;font-size:13px;font-weight:700;line-height:1.3}.w .rc-man-tag{color:var(--color-command-violet);background:#c4b5fd1f;border:1px solid #c4b5fd3d;border-radius:3px;flex:none;padding:1px 6px;font-size:10px;font-weight:600}.w .rc-man-desc{color:var(--color-command-fg);overflow-wrap:anywhere;margin:0;font-size:11.5px;line-height:1.45}.w .rc-man-row{flex-direction:column;gap:3px;min-width:0;display:flex}.w .rc-man-label{color:var(--color-command-muted);text-transform:uppercase;letter-spacing:.04em;font-size:10px;font-weight:600}.w .rc-man-code{background:var(--color-command-chrome);border:1px solid var(--color-command-line);color:var(--color-command-warn);overflow-wrap:anywhere;border-radius:4px;padding:4px 7px;font-size:11px;line-height:1.4;display:block}.w .rc-man-chips{flex-wrap:wrap;gap:4px;min-width:0;display:flex}.w .rc-man-chip{box-sizing:border-box;border:1px solid var(--color-command-line);background:var(--color-command-chrome);max-width:100%;color:var(--color-command-accent);text-align:left;cursor:pointer;overflow-wrap:anywhere;border-radius:4px;padding:2px 6px;font-size:11px;line-height:1.35}.w .rc-man-chip:hover{border-color:var(--color-command-accent);background:#7dd3fc1a}.w .rc-man-chip.is-static{color:var(--color-command-muted);cursor:default}.w .rc-man-chip.is-static:hover{border-color:var(--color-command-line);background:var(--color-command-chrome)}.w .rc-man-chip.is-example{color:var(--color-command-ok)}.w .rc-cmd-status-card{background:var(--color-command-surface);border:1px solid var(--color-command-line);white-space:normal;border-radius:6px;margin:4px 0 6px;padding:9px 10px}.w .rc-status-head{border-bottom:1px solid var(--color-command-line);color:var(--color-command-ok);justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;padding-bottom:5px;font-size:12px;font-weight:600;display:flex}.w .rc-status-head span:last-child{color:var(--color-command-muted);font-size:11px;font-weight:500}.w .rc-status-grid{grid-template-columns:minmax(68px,auto) minmax(0,1fr);gap:2px 10px;font-size:11.5px;line-height:1.45;display:grid}.w .rc-status-key{color:var(--color-command-muted)}.w .rc-status-val{color:var(--color-command-fg);overflow-wrap:anywhere}.w .rc-status-val.is-on{color:var(--color-command-ok)}.w .rc-status-val.is-off{color:var(--color-command-warn)}.w .rc-status-palette{border:1px solid var(--color-command-line);border-radius:3px;height:8px;margin-top:8px;display:flex;overflow:hidden}.w .rc-status-palette span{flex:1}.w .rc-cmd-ls-grid{background:var(--color-command-surface);border:1px solid var(--color-command-line);white-space:normal;border-radius:6px;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px 6px;margin:4px 0 6px;padding:8px;display:grid}.w .rc-cmd-ls-item{min-width:0;color:var(--color-command-accent);font:500 11.5px/1.35 var(--font-command-mono);text-align:left;cursor:pointer;text-overflow:ellipsis;white-space:nowrap;background:0 0;border:1px solid #0000;border-radius:4px;padding:3px 5px;overflow:hidden}.w .rc-cmd-ls-item:hover{background:#7dd3fc1a;border-color:#7dd3fc47}.w .rc-cmd-ls-item.is-util{color:var(--color-command-violet)}.w .rc-command-theme-help{white-space:normal;min-width:0;margin-block:6px 4px}.w .rc-command-theme-help h3{color:var(--color-command-fg);font:600 13px/1.4 var(--font-command-mono);margin:0}.w .rc-command-theme-help p{color:var(--color-command-muted);font:11.5px/1.45 var(--font-command-mono);margin:3px 0 9px}.w .rc-command-theme-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:0;padding:0;list-style:none;display:grid}.w .rc-command-theme-grid li{min-width:0}.w .rc-command-theme-choice{box-sizing:border-box;border:1px solid var(--color-command-line);background:var(--color-command-surface);width:100%;min-height:74px;color:var(--color-command-fg);font:inherit;text-align:left;cursor:pointer;border-radius:6px;flex-direction:column;align-items:stretch;gap:3px;padding:8px;display:flex}.w .rc-command-theme-choice:hover{border-color:var(--color-command-accent);background:var(--color-command-chrome)}.w .rc-command-theme-swatches{height:10px;box-shadow:0 0 0 1px var(--color-command-line);border-radius:2px;margin-bottom:3px;display:flex;overflow:hidden}.w .rc-command-theme-swatches span{flex:1}.w .rc-command-theme-name{font:600 12px/1.35 var(--font-command-mono)}.w .rc-command-theme-choice code{color:var(--color-command-muted);font:10.5px/1.4 var(--font-command-mono);overflow-wrap:anywhere}.w .rc-command-suggestions{background:var(--color-command-chrome);border-top:1px solid var(--color-command-line);scrollbar-width:thin;scrollbar-color:var(--color-command-line) var(--color-command-chrome);flex:none;max-height:132px;margin:0;padding:4px 6px;list-style:none;overflow:hidden auto}.w .rc-command-suggestions[hidden]{display:none}.w .rc-command-suggestions li{min-width:0}.w .rc-command-suggestion{box-sizing:border-box;width:100%;color:var(--color-command-fg);font:11.5px/1.4 var(--font-command-mono);text-align:left;cursor:pointer;background:0 0;border:0;border-radius:4px;justify-content:space-between;align-items:baseline;gap:8px;padding:4px 7px;display:flex}.w .rc-command-suggestion code{text-overflow:ellipsis;white-space:nowrap;min-width:0;max-width:48%;color:var(--color-command-accent);font:600 11.5px/1.4 var(--font-command-mono);flex:0 auto;overflow:hidden}.w .rc-command-suggestion span{text-overflow:ellipsis;white-space:nowrap;min-width:0;color:var(--color-command-muted);text-align:right;flex:1 1 0;font-size:11px;overflow:hidden}.w .rc-command-suggestion:hover,.w .rc-command-suggestion.is-active{color:var(--color-command-fg);background:#7dd3fc1f}.w .rc-command-suggestion.is-active code{color:#bae6fd}.w .rc-command-search{background:var(--color-command-chrome);border-top:1px solid var(--color-command-line);flex:none;padding:6px 8px 6px 12px;transition:border-color .14s}.w .rc-command-search:focus-within{border-top-color:var(--color-command-accent)}.w .rc-command-search form{align-items:center;gap:6px;min-width:0;margin:0;display:flex}.w .rc-terminal-prompt{font:600 12.5px/1.4 var(--font-command-mono);-webkit-user-select:none;user-select:none;flex:none;align-items:center;gap:5px;display:inline-flex}.w .rc-terminal-prompt .rc-prompt-arrow{color:var(--color-command-ok)}.w .rc-command-panel[data-exit=error] .rc-terminal-prompt .rc-prompt-arrow{color:var(--color-command-error)}.w .rc-terminal-prompt .rc-prompt-cwd{color:var(--color-command-violet);font-weight:500}.w .rc-command-input-wrap{flex:1;align-items:center;min-width:0;display:flex;position:relative}.w .rc-command-ghost{pointer-events:none;white-space:pre;font:12.5px/1.4 var(--font-command-mono);letter-spacing:0;text-indent:0;align-items:center;margin:0;padding:0;display:flex;position:absolute;inset:0;overflow:hidden}.w .rc-ghost-prefix{color:#0000;font:inherit;letter-spacing:inherit}.w .rc-ghost-suffix{color:var(--color-command-muted);opacity:.65;font:inherit;letter-spacing:inherit}.w .rc-command-search .ui-input{z-index:1;box-sizing:border-box;width:100%;min-width:0;height:30px;min-height:30px;color:var(--color-command-fg);caret-color:var(--color-command-ok);font:12.5px/1.4 var(--font-command-mono);letter-spacing:0;text-indent:0;box-shadow:none;padding:0;background:0 0;border:0;border-radius:0;outline:none;flex:1;margin:0;padding-block:0;padding-inline:0;position:relative}.w .rc-command-search .ui-input::placeholder{color:var(--color-command-muted);opacity:.7}.w .rc-command-search .ui-input:focus-visible{outline:none}.w .rc-terminal-submit.ui-btn{border:1px solid var(--color-command-line);background:var(--color-command-surface);width:28px;height:28px;min-height:28px;color:var(--color-command-muted);font:600 13px/1 var(--font-command-mono);box-shadow:none;border-radius:5px;flex:none;padding:0}.w .rc-terminal-submit.ui-btn:hover{border-color:var(--color-command-accent);color:var(--color-command-accent);background:#7dd3fc1a}.w .rc-command-help{border-top:1px solid var(--color-command-line);min-height:24px;font:10.5px/1.4 var(--font-command-mono);color:var(--color-command-muted);background:#090d13;flex:none;justify-content:space-between;align-items:center;gap:8px;margin:0;padding:2px 10px;display:flex}.w .rc-statusline-left{align-items:center;gap:8px;min-width:0;display:flex}.w .rc-exit-badge{color:var(--color-command-ok);background:#4ade801f;border-radius:3px;padding:0 5px;font-weight:600}.w .rc-exit-badge.is-err{color:var(--color-command-error);background:#f8717124}.w .rc-cmd-count{color:var(--color-command-muted);white-space:nowrap}.w .rc-statusline-hints{white-space:nowrap;text-overflow:ellipsis;color:var(--color-command-muted);overflow:hidden}.w .rc-command-panel button:active{transform:translateY(1px)}.w .rc-command-panel button:disabled{opacity:.5;cursor:not-allowed;transform:none}.w .rc-command-panel [aria-busy=true]{cursor:progress}.w .rc-command-panel :is(button,[tabindex]):focus-visible{outline:2px solid var(--color-command-accent);outline-offset:1px}.w .rc-command-label,.w .rc-command-status{clip-path:inset(50%);white-space:nowrap;width:1px;height:1px;position:absolute;overflow:hidden}@media (pointer:coarse){.w .rc-command-heading .ui-btn,.w .rc-terminal-submit.ui-btn{width:44px;height:44px;min-height:44px}.w .rc-command-search .ui-input{height:44px;min-height:44px}}@media (prefers-reduced-motion:reduce){.w .rc-command-panel button:active{transform:none}.w .rc-command-search{transition:none}.w[data-rainbow=on] .rc-command-panel:before,.w .rc-rainbow-preview,.w[data-rainbow=on] :is(.panel,.rc-command-panel,.music-settings,.fab,.btn-primary,.rc-term-dot){animation:none}}.w .hd #rc-open-updates{justify-content:center;align-items:center;gap:var(--space-xs);height:auto;min-height:36px;padding:var(--space-xs) var(--space-sm);border:1px solid var(--line);border-radius:var(--rc-radius);background:var(--bg);color:var(--fg);font-family:var(--font-body);box-shadow:none;flex:none;margin-inline-start:auto;font-size:12px;font-weight:500;line-height:1.3;transition:none;display:inline-flex}.w .hd #rc-open-updates svg{flex:none;width:16px;height:16px}@media (hover:hover){.w .hd #rc-open-updates:hover:not(:disabled){background:var(--chip);border-color:var(--mut)}}.w .hd #rc-open-updates:focus-visible{outline:2px solid var(--fg);outline-offset:2px}.w .hd #rc-open-updates:active:not(:disabled){background:var(--chip);border-color:var(--fg)}.w .hd #rc-open-updates:disabled{opacity:.55;cursor:not-allowed}.w .hd #rc-open-updates[aria-busy=true]{cursor:progress}.w .console-updates{flex:none}.w .console-updates p{color:var(--fg);margin:0;font-size:12px;line-height:1.5}.w .console-updates p:not(:empty){padding:var(--space-xs) var(--space-md);border-bottom:1px solid var(--line)}@media (pointer:coarse){.w .hd #rc-open-updates{min-height:44px}}.w .rc-backup-frame{background:0 0;border:0;width:100%;height:112px;display:block;overflow:hidden}.console-theme-help{color:var(--mut);margin:0 0 var(--space-sm);font-size:11px;line-height:1.5}.console-theme-modes{gap:6px;display:flex}.w .console-theme-mode.ui-btn{border:1px solid var(--line);background:var(--surface);width:34px;height:34px;min-height:34px;color:var(--fg);box-shadow:none;border-radius:6px;padding:6px}.w .console-theme-mode.ui-btn:hover{border-color:var(--acc);background:var(--chip)}.w .console-theme-mode.ui-btn[aria-pressed=true]{color:var(--acc);border-color:var(--acc);background:var(--chip);box-shadow:inset 0 0 0 1px var(--acc)}.console-theme-mode svg{pointer-events:none;flex:none;width:20px;height:20px}.w .presets{margin-bottom:var(--space-sm);grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;display:grid}.w .pre{padding:10px var(--space-xs);gap:var(--space-xs);background:0 0;border-radius:7px;flex-direction:column;justify-content:center;min-height:64px;font-size:12px}.w .sec[data-sec=theme] .col{background:0 0;border-radius:0;min-height:44px;font-size:12px;line-height:1.4}.w .pre:hover{background:var(--surface)}.w .console-theme-mode.ui-tooltip{--tt-bg:var(--fg);--tt-text:var(--bg)}.w .console-theme-mode.ui-tooltip:before{font-size:11px;font-weight:500}.w .console-mode-hint{border:1px solid var(--line);background:var(--surface);color:var(--fg);font:500 12px/1.4 var(--font-body);white-space:nowrap;box-shadow:var(--rc-shadow-small);border-radius:6px;margin:0;padding:6px 9px;position:fixed;inset:auto;overflow:visible;transform:translate(-50%,-100%)}.w .console-mode-hint:after{content:\"\";background:var(--surface);border-right:1px solid var(--line);border-bottom:1px solid var(--line);width:6px;height:6px;position:absolute;top:calc(100% - 3px);left:50%;transform:translate(-50%)rotate(45deg)}.w .console-mode-hint{opacity:0;transition-behavior:allow-discrete;transition-property:opacity,display,overlay;transition-duration:.16s;transition-timing-function:ease}.w .console-mode-hint:popover-open{opacity:1}@starting-style{.w .console-mode-hint:popover-open{opacity:0}}@media (prefers-reduced-motion:reduce){.w .console-mode-hint{transition-duration:50ms}}.w .console-theme-mode.tooltip-dismissed:before,.w .console-theme-mode.tooltip-dismissed:after{visibility:hidden;opacity:0}@container rc-console (min-width:460px){.w .body{padding-inline:var(--space-lg)}.w .pre{padding-inline:var(--space-sm);flex-direction:row;justify-content:flex-start}.w .grid{column-gap:var(--space-lg)}}.w :is(#up,#theme-import).ui-btn{background:var(--acc)}@supports (color:color-mix(in lab, red, red)){.w :is(#up,#theme-import).ui-btn{background:color-mix(in srgb,var(--acc) 10%,var(--bg))}}.w :is(#up,#theme-import).ui-btn{border-color:var(--line);color:var(--fg)}.w :is(#up,#theme-import).ui-btn:hover{background:var(--acc)}@supports (color:color-mix(in lab, red, red)){.w :is(#up,#theme-import).ui-btn:hover{background:color-mix(in srgb,var(--acc) 17%,var(--bg))}}.w :is(#up,#theme-import).ui-btn:hover{border-color:var(--line)}.w :is(#clearbg,#theme-export).ui-btn{background:var(--secondary)}@supports (color:color-mix(in lab, red, red)){.w :is(#clearbg,#theme-export).ui-btn{background:color-mix(in srgb,var(--secondary) 5%,var(--bg))}}.w :is(#clearbg,#theme-export).ui-btn{border-color:var(--line);color:var(--mut);font-weight:500}.w :is(#clearbg,#theme-export).ui-btn:hover{background:var(--secondary)}@supports (color:color-mix(in lab, red, red)){.w :is(#clearbg,#theme-export).ui-btn:hover{background:color-mix(in srgb,var(--secondary) 11%,var(--bg))}}.w :is(#clearbg,#theme-export).ui-btn:hover{border-color:var(--line);color:var(--fg)}.w .console-group:has(.presets){border-top:0;padding-top:0;padding-bottom:0}.w .console-theme-help{margin:0 0 var(--space-sm);font-size:12px;line-height:1.5}.w .presets{gap:var(--space-xs);margin-bottom:var(--space-sm);grid-template-columns:repeat(2,minmax(0,1fr))}.w .pre{min-height:40px;padding:var(--space-xs);justify-content:flex-start;gap:var(--space-xs);border-radius:4px;flex-direction:row;font-weight:500}.w .sw{border-radius:2px;flex:none;width:40px;height:20px}.w .sec[data-sec=theme] .grid{gap:0 var(--space-sm);margin-bottom:0}.w .sec[data-sec=theme] .col{border:0;border-bottom:1px solid var(--line);padding:var(--space-xs) 0;justify-content:space-between;gap:var(--space-xs);flex-direction:row-reverse;min-height:52px;font-size:12px;font-weight:400;transition:none}.w .sec[data-sec=theme] .col:nth-last-child(-n+2){border-bottom:0}.w .sec[data-sec=theme] .col input[type=color]{width:28px;height:28px;box-shadow:none;border-radius:4px}.w .sec[data-sec=theme] .col input[type=color]::-webkit-color-swatch{border-radius:3px}.w .console-theme-help{margin-bottom:var(--space-xs);font-size:11px;line-height:1.5}.w .console-group:has(.presets)>h4{margin-bottom:var(--space-xs)}@container rc-console (min-width:460px){.w .sec[data-sec=theme] .console-group:has(.grid){grid-column:1/-1}.w .sec[data-sec=theme] .grid{grid-template-columns:repeat(3,minmax(0,1fr))}.w .sec[data-sec=theme] .col:nth-last-child(-n+3){border-bottom:0}.w .console-group:has(.presets){grid-column:1/-1}.w .presets{grid-template-columns:repeat(3,minmax(0,1fr))}}@container rc-console (max-width:360px){.w .console-theme-mode.ui-btn{width:40px;height:40px;min-height:40px}.w .pre{min-height:44px}.w .console-group:has(.presets)>h4{margin-bottom:var(--space-2xs)}.w .console-group:has(.presets)>.fld{margin-block:var(--space-2xs)}.w .presets{row-gap:var(--space-2xs)}}.w .console-group:has([data-k=fontSize]){--font-well:var(--bg);--font-rule:var(--line);--font-track:var(--mut)}@supports (color:color-mix(in lab, red, red)){.w .console-group:has([data-k=fontSize]){--font-track:color-mix(in srgb,var(--mut) 42%,var(--bg))}}.w .console-group:has([data-k=fontSize]){margin-block:var(--space-md);padding:var(--space-sm) var(--space-md) var(--space-md);border-block:1px solid var(--font-rule);background:var(--font-well);border-inline-start:0}.w .console-group:has([data-k=fontSize])>h4{justify-content:space-between;align-items:baseline;gap:var(--space-sm);margin:0 0 var(--space-sm);font-size:13px;line-height:1.3;display:flex}.w .console-group:has([data-k=fontSize])>h4:after{content:\"Aa\" / \"\";color:var(--fg);letter-spacing:-.08em;flex:none;font-size:1.35em;font-weight:650;line-height:1}.w .console-group:has([data-k=fontSize]) .fld{align-items:start;gap:var(--space-2xs);padding-block:var(--space-sm);border-block-end:1px solid var(--line);grid-template-columns:minmax(0,1fr);margin:0;display:grid}.w .console-group:has([data-k=fontSize]) .fld:last-child{border-block-end:0;padding-block-end:0}.w .console-group:has([data-k=fontSize]) .fld>span:first-child{color:var(--fg);font-size:12px;font-weight:600;line-height:1.35}.w .console-group:has([data-k=fontSize]) .fld .inl{align-items:center;gap:var(--space-sm);min-inline-size:0;grid-template-columns:minmax(0,1fr) auto;width:100%;display:grid}.w .console-group:has([data-k=fontSize]) input[type=range]{appearance:none;block-size:24px;inline-size:100%;min-inline-size:0;accent-color:var(--fg);cursor:pointer;background:0 0;border:0;margin:0;padding:0}.w .console-group:has([data-k=fontSize]) input[type=range]:focus-visible{outline:2px solid var(--fg);outline-offset:3px}.w .console-group:has([data-k=fontSize]) input[type=range]::-webkit-slider-runnable-track{border-radius:var(--rc-radius);background:var(--font-track);block-size:4px}.w .console-group:has([data-k=fontSize]) input[type=range]::-moz-range-track{border-radius:var(--rc-radius);background:var(--font-track);block-size:4px}.w .console-group:has([data-k=fontSize]) input[type=range]::-webkit-slider-thumb{appearance:none;border:2px solid var(--fg);background:var(--bg);block-size:14px;inline-size:14px;box-shadow:var(--rc-shadow-small);border-radius:50%;margin-block-start:-5px}.w .console-group:has([data-k=fontSize]) input[type=range]::-moz-range-thumb{border:2px solid var(--fg);background:var(--bg);block-size:14px;inline-size:14px;box-shadow:var(--rc-shadow-small);border-radius:50%}.w .console-group:has([data-k=fontSize]) .val{min-inline-size:3.5rem;padding:var(--space-2xs) var(--space-xs);border:1px solid var(--font-rule);border-radius:var(--rc-radius);background:var(--bg);color:var(--fg);font-variant-numeric:tabular-nums;text-align:center;font-size:12px;font-weight:600;line-height:1.35}.w .console-group:has([data-k=fontSize]) input[type=text]{min-block-size:44px;inline-size:100%;padding-inline:var(--space-sm);border:1px solid var(--line);border-radius:var(--rc-radius);background:var(--bg);color:var(--fg);font-size:14px;line-height:1.4}.w .console-group:has([data-k=fontSize]) input[type=text]::placeholder{color:var(--mut);opacity:1}.w .console-group:has([data-k=fontSize]) input[type=text]:hover:not(:disabled){border-color:var(--fg)}.w .console-group:has([data-k=fontSize]) input[type=text]:focus-visible{border-color:var(--fg);outline:2px solid var(--fg);outline-offset:3px}@container rc-console (min-width:460px){.w .sec[data-sec=theme] .console-group:has([data-k=fontSize]){grid-column:1/-1}.w .sec[data-sec=theme] .console-group:has([data-k=fontSize]) .fld{align-items:center;gap:var(--space-md);grid-template-columns:minmax(7rem,.3fr) minmax(0,1fr)}.w .sec[data-sec=theme] .console-group:has([data-k=fontSize]) .fld>span:first-child{align-self:center}}@container rc-console (max-width:360px){.w .console-group:has([data-k=fontSize]){padding-inline:var(--space-sm)}.w .console-group:has([data-k=fontSize]) .fld .inl{gap:var(--space-xs)}}.w .sec[data-sec=license] .rc-license-text{color:var(--fg);margin:0 0 8px;font-size:12px;line-height:1.55}.w .sec[data-sec=license] .rc-license-text:last-child{margin-bottom:0}.w .sec[data-sec=license] .rc-license-list{color:var(--fg);flex-direction:column;gap:6px;margin:0;padding-left:16px;font-size:12px;line-height:1.5;display:flex}.w .sec[data-sec=license] .rc-license-warn{border-left:3px solid var(--acc);background:var(--surface);color:var(--fg);border-radius:4px;padding:10px 12px;font-size:12px;line-height:1.55}.w .sec[data-sec=license] .rc-license-link{color:var(--acc);text-underline-offset:2px;text-decoration:underline}.w .sec[data-sec=license] .rc-license-meta{color:var(--mut);margin:8px 0 0;font-size:11px}[data-rc-panel],[data-rc-launcher]{translate:0}.w{--color-base-100:var(--bg);--color-base-200:var(--surface);--color-base-300:var(--line);--color-base-content:var(--fg);--color-primary:var(--acc);--color-primary-content:var(--bg);--color-secondary:var(--secondary);--color-secondary-content:var(--bg);--radius-field:.375rem;--size-field:.25rem;--border:1px;--depth:0;--noise:0}.w .panel{width:min(var(--console-width,380px),calc(100dvw - 32px));height:min(var(--console-height,620px),calc(100dvh - 96px));border-radius:var(--rc-radius);border-color:var(--line);max-height:calc(100dvh - 96px);box-shadow:var(--rc-shadow);isolation:isolate;container:rc-console/inline-size}.w .panel.open{animation:none}.w .panel{box-sizing:border-box;font-family:var(--font-body);background-image:none}.w .console-sizebar{padding:7px var(--space-md);border-top:1px solid var(--line);background:var(--surface);flex:none;align-items:center;gap:6px;display:flex}.w .console-sizebar .sm.ui-btn{padding:var(--space-2xs) var(--space-xs);background:0 0;border-color:#0000;min-height:28px;font-size:11px}.w .console-sizebar .sm[aria-pressed=true]{border-color:var(--acc);color:var(--acc);background:var(--chip)}.console-size-readout{color:var(--mut);font-variant-numeric:tabular-nums;white-space:nowrap;margin-left:auto;font-size:10px}.w .console-size-grip{width:28px;height:24px;min-height:0;color:var(--mut);cursor:nesw-resize;touch-action:none;z-index:2;opacity:.45;background:0 0;border:0;border-radius:0 18px 0 8px;padding:5px;transition:opacity .12s;position:absolute;top:0;right:0}.w .console-size-grip svg{pointer-events:none;width:12px;height:12px}.w .console-size-grip:hover,.w .console-size-grip:focus-visible,.w .panel.is-resizing .console-size-grip{opacity:1}.w .console-size-grip:hover,.w .console-size-grip:focus-visible{color:var(--acc);background:var(--chip)}.w .console-size-grip:focus-visible{outline-offset:-3px}.w .panel.is-resizing{-webkit-user-select:none;user-select:none;cursor:nesw-resize;animation:none}.console-size-help{clip-path:inset(50%);width:1px;height:1px;position:absolute;overflow:hidden}.w .hd{gap:var(--space-sm);background:0 0;flex:none;padding:14px 18px 10px}.w .hd small{vertical-align:middle;border:0;border-radius:0;padding:0;font-size:11px}.w .x{width:32px;height:32px;color:var(--mut);flex:none;place-items:center;padding:0;display:grid}.w .tabs{margin:0 var(--space-md);border:0;border-bottom:1px solid var(--line);scrollbar-width:thin;scroll-snap-type:inline proximity;background:0 0;border-radius:0;flex:none;gap:0;padding:0;overflow-x:auto}.w .tab{min-width:max-content;height:42px;padding:var(--space-xs) 6px;scroll-snap-align:start;border-radius:4px;flex:auto;justify-content:center;align-items:center;gap:6px;font-size:12px;font-weight:600;transition:color .16s,background-color .16s;display:flex;position:relative}.w .tab svg{flex:none;width:16px;height:16px}.w .tab.act{box-shadow:none}.w .tab[aria-selected=true]{color:var(--acc);background:0 0}.w .tabs{position:relative}.w .tabs:after{content:\"\";border-bottom:2px solid var(--acc);pointer-events:none;width:28px;transform:translate(var(--tab-indicator-x,0px),var(--tab-indicator-y,0px));border-radius:2px;position:absolute;top:0;left:0}.w .tabs.indicator-ready:after{visibility:visible}.w .body{min-height:0;scroll-padding:var(--space-md);scrollbar-gutter:stable;padding:14px 18px 20px}.console-intro{margin-bottom:20px}.console-intro h3{letter-spacing:-.4px;color:var(--fg);margin:0 0 6px;font-size:19px}.console-intro p{color:var(--mut);max-width:48ch;margin:0;font-size:12px;line-height:1.6}.w h4{letter-spacing:0;text-transform:none;color:var(--fg);margin-bottom:10px;font-size:13px;font-weight:650}.w .fld{min-height:36px;margin:10px 0;line-height:1.5}.w .fld input[type=text],.w .fld select{background:var(--surface);border-radius:6px;width:160px;min-height:36px}.w .fld input[type=range]{width:145px}.w .sm.ui-btn{height:auto;min-height:34px;box-shadow:none;background:var(--surface);border:1px solid var(--line);color:var(--fg);padding:var(--space-xs) 10px;font-size:11px;font-weight:600}.w .sm.ui-btn:hover{background:var(--chip);border-color:var(--acc)}.w .tg{border:0;border-bottom:1px solid var(--line);gap:var(--space-md);background:0 0;border-radius:0;margin-bottom:0;padding:13px 0;line-height:1.5;position:relative}.w .console-group>.tg:last-child{border-bottom:0}.w .tg.sub{margin-left:var(--space-sm);padding-left:var(--space-sm);border-left:2px solid var(--line);background:0 0}.w .tg b{font-size:13px;font-weight:600}.w .tg span{margin-top:3px;font-size:12px}.w .tg input{opacity:0;clip-path:inset(50%);width:1px;height:1px;display:block;position:absolute}.w .tg:has(input:focus-visible){outline:2px solid var(--acc);outline-offset:3px}.w .tg.off{opacity:.5}.w .tg[data-tg=sourceFirst]{border-color:var(--line);background:0 0}.w .sl{border-radius:20px;width:38px;height:22px}.w .sl:after{width:18px;height:18px}.w .tg input:checked+.sl:after{transform:translate(16px)}.w .ft{padding:var(--space-xs) var(--space-md);background:var(--surface);flex:none;gap:6px;font-size:10px}.w .stat{padding:10px var(--space-sm);border:0;border-left:2px solid var(--line);background:var(--surface);border-radius:0;line-height:1.6}.w .stat:empty{display:none}.w .mt{margin-top:22px}.w .row2{gap:var(--space-xs)}.w .row2+.tg{margin-top:var(--space-sm)}.w .sm.wide{margin-top:var(--space-sm);display:flex}.w :is(button,input,select,a):focus-visible{outline:2px solid var(--acc);outline-offset:3px}.w .pill{background:var(--surface);color:var(--fg);border:1px solid var(--line);box-shadow:var(--rc-shadow-small)}.w .pill.on{background:var(--acc);color:var(--bg);border-color:#0000}.w .pill.busy{background:var(--secondary);color:var(--bg);border-color:#0000}.w .dot{background:currentColor}.w .pill.busy .dot{animation:none}.w .btn{transition:background-color .16s,color .16s}.w .btn:active{transform:none}@media (prefers-reduced-motion:no-preference){.w .panel.is-size-preset:not(.is-resizing){transition:width .24s cubic-bezier(.2,.8,.2,1),height .24s cubic-bezier(.2,.8,.2,1)}.w .tabs:after{transition:transform .22s cubic-bezier(.2,.8,.2,1)}.w .panel.open{animation:.2s cubic-bezier(.2,.8,.2,1) console-open}.w .sec.act{animation:none}.w .pill.busy .dot{animation:1.2s 3 pulse}}@keyframes console-open{0%{opacity:0;transform:translateY(10px)scale(.985)}to{opacity:1;transform:none}}.w .panel.is-resizing{animation:none}@keyframes console-section{0%{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){.w .sl:after{transition:none}}@container rc-console (max-width:360px){.w .hd{padding:14px var(--space-md) 10px}.w .tabs{margin:0 10px}.w .tab{min-width:64px;padding:6px var(--space-2xs);flex-direction:column;flex:1 0 64px;gap:3px;height:52px;font-size:11px}.w .body{padding:18px var(--space-sm)}.w .ft{padding:var(--space-sm)}.w .fld input[type=text],.w .fld select{width:140px}.w .fld input[type=range]{width:110px}}.w .sl{background:var(--mut)}@supports (color:color-mix(in lab, red, red)){.w .sl{background:color-mix(in srgb,var(--mut) 45%,var(--bg))}}.w .btn:hover{transform:none}.w .hd{padding:var(--space-md) var(--space-md) var(--space-sm);background:var(--surface);border-bottom:1px solid var(--line)}.w .hd b{letter-spacing:-.02em;font-size:18px;font-weight:600}.w .hd small{margin-left:var(--space-xs);color:var(--mut);font-size:11px}.w .tabs{padding:0 var(--space-xs);background:var(--surface);margin:0}.w .tab{white-space:nowrap;border-radius:0;height:48px;font-size:12px;font-weight:500}.w .tab[aria-selected=true]{color:var(--fg);background:var(--chip);font-weight:600}.w .body{padding:var(--space-md);scroll-padding:var(--space-md)}.w .console-intro{margin:0 0 var(--space-md)}.w .console-intro p{font-size:12px;line-height:1.5}.w .console-group{min-width:0;padding:var(--space-md) 0;border-top:1px solid var(--line)}.w .console-group h4{margin:0 0 var(--space-sm);font-size:14px;font-weight:600;line-height:1.4}.w .console-group .mt{margin-top:var(--space-md)}.w .console-group>h4.mt{margin-top:0}.w .fld{gap:var(--space-xs);margin:var(--space-xs) 0;font-size:12px}.w .fld input[type=text],.w .fld select{border-color:var(--mut);height:36px;font-size:12px}.w .tg{padding:var(--space-sm) 0;gap:var(--space-sm)}.w .tg span{font-size:12px;line-height:1.5}.w .console-sizebar{padding:var(--space-xs) var(--space-sm);gap:var(--space-2xs);background:var(--surface)}.w .console-sizebar .sm.ui-btn{min-height:32px;padding:var(--space-2xs) var(--space-xs);font-size:12px}.w .console-size-readout{font-size:11px}.w .ft{padding:var(--space-xs) var(--space-sm);background:var(--bg);font-size:11px}.w .sm.ui-btn{border-radius:4px;font-size:12px;font-weight:500}.w .x{width:36px;height:36px}.w :is(.pre,.tab,.sm,.x):disabled{cursor:not-allowed;opacity:.55}.w :is(button,input,select,a,[tabindex]):focus-visible{outline:2px solid var(--fg);outline-offset:2px;transition:none}.w .tg:has(input:focus-visible){outline-color:var(--fg)}@container rc-console (min-width:460px){.w .sec.act{column-gap:var(--space-lg);grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;display:grid}.w .console-intro,.w .sec>.tg{grid-column:1/-1}.w .fld{flex-wrap:wrap}.w .fld input[type=text],.w .fld select{max-width:100%}}@container rc-console (max-width:360px){.w .hd{padding:var(--space-sm)}.w .tabs{padding:0 var(--space-2xs);margin:0}.w .body{padding:var(--space-sm)}.w .tab{height:52px}.w .ft{padding:var(--space-xs)}.w .console-sizebar{padding-block:var(--space-2xs)}.w .console-intro{margin-bottom:var(--space-2xs)}.w .body{padding-top:var(--space-xs)}}@media (pointer:coarse){.w :is(.sm.ui-btn,.pre,.console-theme-mode.ui-btn,.x){min-height:44px}.w .console-theme-mode.ui-btn,.w .x{min-width:44px}}.w .hd{padding-block:var(--space-sm)}.w .console-intro{margin-bottom:var(--space-xs)}@keyframes pulse{50%{opacity:.5}}";
const GEAR_ICON_B64 = "iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAYAAABXAvmHAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAiWSURBVGhD7VlraFXLFT7GV32/jdFkz1qzz4kxFV/xVf/Exx8f0Fuxhqr1ieCLqlCqIDX2h0LVHwoVCra0Wl+orVh/XEqF6q2giFxfFRXUJl6xVW9oNBEljXHKN+zZ7LPO3icn9/YWC36wOGfPmTPzrTVrrVkzO5X6iI/4sMHMC5j5D1rrz7TWvy4rK5so+3yQUEp9S2v9q3Q6bSC+79tPrXUrEX1X9v+fYuTIkX201rWBVa9qrX+nlPoOMxdrrful0+m+RPRXEGbmLIEiRPQCfeS43xgqKioGMXN5aWnpQKUUMfPdTCZjyTjLghwRNYMcM9ehXZKPKqGUmiHn+a+DmX/MzJ8z87+Y+T0zNxDRsyRyWutQ5G9SASKqwRy+75f5vl/DzD/UWo+WHL4yiOi3zsqOUCHk8olSCsTdGJ8T0U+ZudnFidYaRvplKpUqknw6BKXU9Dj/7aiA8IgRI8yAAQOs4PvQoUNNWVlZ6H7SIDCaUupnklOHQES1HVUAli0tLTVDhgwx/fr1s4TxPGHCBLNmzRpz8uRJc+PGDXPu3DlTUVFhlZBjQAKFGhBvklfBIKI/J/l5VIYPH24GDhxo+vbta4lXVlaaBQsWmD179liit2/fNs3NzUZi2bJlZtCgQTnjRZXQWtcrpb4nubULz/NKiKhFLm10cM/zLPFJkyaZ1atXm/3795uLFy+aFy9eSK5ZaGlpMVeuXDFjx461qyPHjopzL9/3qyTHvNBae8zclqQA/Bpy4MAB8/r1a8kxC69evTK3bt0yx44dM4sXLzbTpk2zcQDySeNHBW5MREckx/bQmZlvJLkQLL9ixQrJ1eLRo0fmxIkTZt26daaqqsoGbCqVCgXkobwcM0kCV2pSSq2UJPNCKTU/TgEM2KNHDzN//vyQ9JMnT8yiRYvM6NGjTdeuXbMIQzp16mR69epliRdidSn4D1aiQ0ow8/fjFMBAIAPLuuB88OBBFuEuXbqY/v37m2HDhllXQXaKS5cdkYDLP0pKSnpKrrEgop/EpVG0gRyIgjjQ1NRk3QptxcXFYT9H+usQj0oQ0N+WXGPBzOuSFHBkL126FLrR5MmTbe4PdtOc/2EVoJzbH/As+xQiWuuM5BoLIhqJ2keSgVVBBAocPHgwVGD79u2WWLQvfB59sUfgc/bs2TZzbd261abhjigR1E5/q66u7iK5JkIp9XMZB3iGX0OB5cuXhwocPXrUWhfEEB8gjU1u1qxZZufOnebatWvm/fv3Yf+FCxeawYMH5xBNkiCd/khyzAsEDLb06CrgO0oAKDBlypSQ0IULF2zwwupz5swxe/fuNTdv3swi7YCYmTp1qlVUEo0TzElEX1ZWVvaWHPPC9/1pWuuWmMGsAiDw5s0bSwo78OHDh8PAjsP169fNjh07zMSJE015ebkdD6uGvUG6alQC62+R/NoFEZ2XLuSUgLWhBKycD1evXjW1tbW2dED/6upqu1ovX7409+7dM/v27TOjRo2yiSFOiaCtMZVKFe77AI6HceQhaO/Zs6cldOjQoSzC2BvOnz9vAxUbW3R/2L17d1ZfB+ze8+bNs0kgTglmbtVa/6lDhR0RHY1LoxC0I0hBasuWLSERlMsuwKWg2Iuirq7OvHv3LnyGKyJLoaKNUwJGKziQ0+n0ECJqihvIDeZqHFjO4ciRIznEIRs2bAj7AIiD7t2721i4c+dO2H737l2buZJqpYDPv9PpdKnknAVmnpxE3g3kLI2AdpaET6PuiZIfP358+Htra6tZv359joL3798PlUCNlS+9wnhKqR9IzlnwPFTTuX+OKgArYfKioiJrOaCtrc2MGzcuJAZlEMQOCFxUqdg/Vq5caVatWmU2btyY1ef06dM2oOWcUQWIaJnknANm/mNSDDhxlefx48dDAkuXLg0ViLpXoaivr7ebYZwbBV7xGlWC5JsDpVR/Zq5PciVYAmU1iCLjOOC7U+Ds2bNZ5ArBmTNnbCDHlRkBl/p0Ot1d8s0BtNRaN+ZToE+fPjmWRkmBNqTZ58+f27a3b9+aGTNm2H44CMF98AlZsmSJ9XuUFjgn40YCKyDni86L+yPJNwdE9Pt8LhStSseMGRMqcPnyZduG4s3t0g8fPswK2qh07tw5DHwo3d6hJzjY7Jd8JXCkrGtvIGQLTIwNqLGx0ZLFGRjlQe/evcPzckNDg7UsiOIsAcXxX3ebgdXZtWuXmTt3rk2jci45LxHtlIQlipj57/kUiO4FEFjewe3A2JEdnj59astvZB2kUmSjbdu2mVOnToUnO9RTUDTpvsjNS0SfSMI5IKJj+VwIA5WUlIQKwIq4LsGO67ITLrSQ+wvF48eP7dhJMQCD4vIYG63kmwPf99PM/DxpFaAAqkjp01KmT59uT275FIHlkbFmzpxpz9FyrqjgvsrzPC35xgKBnFTQQTEstdx5XZUqBePU1NSYtWvXms2bN5tNmzbZCzEceBBD6IPPfKvu5iWiKZJrLHA/Cp+Ug7iB8CmvUXBj4bJTRwUBnGSwiLTBOyTXWOBtCzP/M2oVEA8C6Uu0I9tESXTr1s1aEa7gNrpCBCk0hmyWBPPeSaVSnSTXRHieV6m1vsDM7wKrf4EbCyLailOVvHlDCsVEThAnLl1idUDUCTZCuI3z+6R4cwJv0FpvlhwLAq4zMpnM2OLi4l54VkrZaxdMiltmEEKOl0SgBPpBooo5ce2SrFtpfEICV75SVVXVVXL7Skin0767AI4Scs9RIkHgvWzPwlGliegLIrqF4k1r/QxvO1GfSR5fC8y8PmrFYJdsYubPcPAIyD8joo24UQMZt2pScads8HujqzgrKipKvtG3mURUzcy/wZlVa/0LxAzaM5kMfG5c1Gqe501g5k9xVcPMeJN5gplXBy8RofBbrfVflFLjsib50OB53gC8S462lZeXM95LRNs+4v8F/wHyX6fIHWH5agAAAABJRU5ErkJggg==";

const TAB_INFO = {
  theme: ['Giao diện', 'Giao diện', 'Cài đặt màu sắc và kiểu hiển thị.', '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M3 10h18M10 10v11"/>'],
  feat: ['Tiện ích', 'Tiện ích', 'Cài đặt nhập liệu, sao chép và gửi câu trả lời.', '<path d="m13 3-9 11h7l-1 7 10-12h-7z"/>'],
  ocr: ['Văn bản', 'Văn bản', 'Cài đặt sao chép văn bản và nhận dạng chữ trong ảnh.', '<path d="M5 4h14M12 4v16M8 20h8"/>'],
  license: ['ToS', 'ToS', 'Điều khoản sử dụng (ToS), mục đích, miễn trừ trách nhiệm và giấy phép GPL-3.0.', '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>'],
};

const KIT_CSS = `
:host{all:initial}
*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.w{--bg:#fff;--fg:#0f172a;--mut:#64748b;--line:#e2e8f0;--chip:#f1f5f9;--acc:#2563eb;--shadow:0 12px 40px rgba(15,23,42,.28)}
@media (prefers-color-scheme:dark){.w{--bg:#1e293b;--fg:#f1f5f9;--mut:#94a3b8;--line:#334155;--chip:#334155;--shadow:0 12px 40px rgba(0,0,0,.55)}}
.dock{position:fixed;left:16px;bottom:16px;display:flex;gap:8px;align-items:center}
.btn{border:none;cursor:pointer;color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.3);transition:transform .12s,background .2s}
.btn:hover{transform:translateY(-1px)} .btn:active{transform:scale(.96)}
.gear{width:40px;height:40px;padding:0;display:grid;place-items:center;border-radius:0;background:transparent;box-shadow:none;font-size:18px}.gear img{width:40px;height:40px;filter:drop-shadow(0 0 3px rgba(0,0,0,.65))}.gear:focus-visible{outline:2px solid var(--acc,#60a5fa);outline-offset:3px}
.pill{height:40px;padding:0 14px 0 12px;border-radius:20px;font:600 12px system-ui;display:flex;align-items:center;gap:7px;background:#94a3b8}
.pill.on{background:#16a34a} .pill.busy{background:#d97706}
.dot{width:8px;height:8px;border-radius:50%;background:#fff;opacity:.9}
.pill.busy .dot{animation:pulse 1s infinite}
@keyframes pulse{50%{opacity:.25;transform:scale(.7)}}
.panel{position:fixed;left:16px;bottom:68px;width:320px;max-height:min(78vh,640px);display:none;flex-direction:column;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);overflow:hidden;font-size:13px}
.panel.open{display:flex;animation:pop .14s ease-out}
@keyframes pop{from{opacity:0;transform:translateY(8px) scale(.98)}}
.hd{display:flex;align-items:center;justify-content:space-between;padding:12px 14px 6px}
.hd b{font-size:14px} .hd small{color:var(--mut);margin-left:6px}
.x{cursor:pointer;border:none;background:none;color:var(--mut);font-size:16px;padding:2px 6px;border-radius:6px}
.x:hover{background:var(--chip)}
.tabs{display:flex;gap:4px;margin:4px 14px 0;padding:3px;background:var(--chip);border-radius:10px}
.tab{flex:1;border:none;background:none;color:var(--mut);padding:6px;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer}
.tab.act{background:var(--bg);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,.15)}
.body{padding:12px 14px;overflow:auto;flex:1;scrollbar-gutter:stable;scrollbar-width:auto;overscroll-behavior:contain}
.body::-webkit-scrollbar{width:6px}.body::-webkit-scrollbar-track{background:transparent}.body::-webkit-scrollbar-thumb{background:var(--mut);border-radius:12px}.body::-webkit-scrollbar-button{display:none;width:0;height:0}
input[type=range]{appearance:none;height:6px;border-radius:99px;background:linear-gradient(to right,var(--acc) var(--fill,50%),var(--line) var(--fill,50%));outline-offset:5px}
input[type=range]::-webkit-slider-thumb{appearance:none;width:14px;height:14px;border-radius:50%;background:var(--acc);cursor:pointer}
input[type=range]:focus-visible{outline:2px solid var(--acc)}
.w .sl{background:var(--switch-off)}
.w .sl:after{background:var(--switch-knob)}
.w .tg input:checked+.sl{background:var(--acc)}
.w .tg input:checked+.sl:after{background:var(--switch-on-knob)}
.w input[type=checkbox]{accent-color:var(--acc)}
.sec{display:none} .sec.act{display:block}
h4{margin:0 0 8px;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--mut)}
.presets{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}
.pre{border:1px solid var(--line);background:var(--bg);color:var(--fg);border-radius:10px;padding:5px 9px 5px 6px;font-size:12px;cursor:pointer;display:flex;align-items:center;gap:6px}
.pre:hover{border-color:var(--acc)}
.sw{display:inline-flex;width:22px;height:14px;border-radius:5px;overflow:hidden;border:1px solid rgba(0,0,0,.15)}
.sw i{flex:1}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px 10px;margin-bottom:14px}
.col{display:flex;align-items:center;gap:8px;font-size:12px;cursor:pointer}
.col input{width:30px;height:30px;border:1px solid var(--line);border-radius:8px;padding:0;background:none;cursor:pointer;flex:none}
.sec[data-sec="theme"] .grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.sec[data-sec="theme"] .col{position:relative;min-width:0;min-height:46px;box-sizing:border-box;padding:8px;gap:9px;border:1px solid var(--line);border-radius:12px;background:var(--bg);color:var(--fg);font-weight:500;line-height:1.35;transition:border-color .15s,background .15s,box-shadow .15s}
.sec[data-sec="theme"] .col:hover{border-color:var(--acc);background:color-mix(in srgb,var(--acc) 8%,var(--bg))}
.sec[data-sec="theme"] .col:focus-within{border-color:var(--acc);outline:2px solid var(--acc);outline-offset:2px}
.sec[data-sec="theme"] .col input[type=color]{appearance:none;-webkit-appearance:none;box-sizing:border-box;width:30px;height:30px;padding:0;border:1px solid var(--line);border-radius:9px;background:var(--bg);box-shadow:0 1px 3px #0002;outline:none}
.sec[data-sec="theme"] .col input[type=color]::-webkit-color-swatch-wrapper{padding:0}
.sec[data-sec="theme"] .col input[type=color]::-webkit-color-swatch{border:0;border-radius:8px}
.sec[data-sec="theme"] .col input[type=color]::-moz-color-swatch{border:0;border-radius:8px}
@media(prefers-reduced-motion:reduce){.sec[data-sec="theme"] .col{transition:none}}
.fld{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:8px 0;font-size:12px}
.fld input[type=text],.fld select{width:150px;padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--fg);font-size:12px}
.fld input[type=range]{width:130px;accent-color:var(--acc)}
.val{color:var(--mut);min-width:26px;text-align:right}
.sm{border:1px solid var(--line);background:var(--chip);color:var(--fg);border-radius:8px;padding:6px 10px;font-size:12px;cursor:pointer}
.sm:hover{border-color:var(--acc)}
.row2{display:flex;gap:6px}
.tg{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid var(--line);cursor:pointer}
.tg.sub{padding-left:16px}
.tg:last-of-type{border-bottom:none}
.tg b{display:block;font-size:13px;font-weight:600} .tg span{display:block;font-size:11px;color:var(--mut);margin-top:1px}
.tg input{display:none}
.sl{flex:none;width:36px;height:20px;border-radius:10px;background:#cbd5e1;position:relative;transition:background .18s}
.sl:after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .18s;box-shadow:0 1px 3px rgba(0,0,0,.3)}
.tg input:checked+.sl{background:var(--acc)} .tg input:checked+.sl:after{transform:translateX(16px)}
.tg.off{opacity:.45;pointer-events:none}
.ft{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;border-top:1px solid var(--line);font-size:11px;color:var(--mut)}
kbd{background:var(--chip);border:1px solid var(--line);border-radius:5px;padding:1px 5px;font:600 10px system-ui}
.inl{display:flex;align-items:center;gap:6px}
.mt{margin-top:14px}
.fl{flex:1}
.chk{display:flex;align-items:center;gap:4px;font-size:12px;cursor:pointer}
.wide{width:100%;margin-top:6px}
[hidden]{display:none!important}
.stat{padding:8px 10px;border-radius:10px;background:var(--chip);font-size:11px;color:var(--mut);margin-top:12px;word-break:break-word}
`;

function mountConsoleShell(mountFeatures) {
  try {
    mountConsoleInner(mountFeatures);
  } catch (e) {
    log('⚠ initUI lỗi:', (e && e.stack) || e);
    toast('⚠ Lỗi giao diện: ' + ((e && e.message) || e));
  }
}

function mountConsoleInner(mountFeatures) {
  if (document.getElementById('rc-kit')) return;

  const host = document.createElement('div');
  host.id = 'rc-kit';
  host.style.cssText = 'position:fixed;left:0;bottom:0;z-index:2147483647;';
  const root = host.attachShadow({mode: 'open'});

  root.innerHTML = `
<div class="w">
  <div class="panel" id="panel">
    <div class="hd"><div><b>Ultimate RC</b><small>v${HUB_VER}</small></div><button class="x ui-btn ui-btn-ghost" id="rk-close" title="Đóng (Esc)" aria-label="Đóng cài đặt">✕</button></div>
    <div class="tabs" role="tablist" aria-label="Cài đặt Ultimate RC" focusgroup="tablist nomemory">
      <button type="button" class="tab" id="rc-tab-theme" data-tab="theme" role="tab"></button>
      <button type="button" class="tab" id="rc-tab-feat" data-tab="feat" role="tab"></button>
      <button type="button" class="tab" id="rc-tab-ocr" data-tab="ocr" role="tab"></button>
      <button type="button" class="tab" id="rc-tab-license" data-tab="license" role="tab"></button>
    </div>
    <div class="body">
      <div class="sec" hidden data-sec="theme" role="tabpanel" aria-labelledby="rc-tab-theme"></div>
      <div class="sec" hidden data-sec="feat" role="tabpanel" aria-labelledby="rc-tab-feat"></div>
      <div class="sec" hidden data-sec="ocr" role="tabpanel" aria-labelledby="rc-tab-ocr"></div>
      <div class="sec" hidden data-sec="license" role="tabpanel" aria-labelledby="rc-tab-license"></div>
    </div>
    <div class="ft"><span>Mở/đóng: <kbd>Alt</kbd>+<kbd>C</kbd> · Đóng: <kbd>Esc</kbd></span><button class="sm" id="rk-reset">Đặt lại</button></div>
  </div>
  <div class="dock">
    <button class="btn gear" id="gear" title="Cài đặt (Alt+C)" aria-expanded="false"><img alt="Ultimate RC" width="28" height="28" style="display:block;object-fit:contain;pointer-events:none" src="data:image/png;base64,${GEAR_ICON_B64}"></button>
    <button class="btn pill" id="pill"><i class="dot"></i><span id="pt">OCR</span></button>
  </div>
</div>`;

  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(KIT_CSS + CONSOLE_CSS);
    root.adoptedStyleSheets = [sheet];
  } catch (e) {
    const st = document.createElement('style');
    st.textContent = KIT_CSS + CONSOLE_CSS;
    root.prepend(st);
  }

  document.body.appendChild(host);

  const $ = s => root.querySelector(s);
  const $$ = s => [...root.querySelectorAll(s)];
  const panel = $('#panel');
  const pill = $('#pill');
  const tablist = $('.tabs');
  const tabButtons = $$('.tab');
  const tabScroll = new Map();
  let currentTab = null;

  // Populate tab icons, labels, and section intros.
  for (const b of tabButtons) {
    const [label, , , path] = TAB_INFO[b.dataset.tab];
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg><span></span>';
    b.querySelector('span').textContent = label;
  }
  for (const s of $$('.sec')) {
    const intro = document.createElement('div');
    intro.className = 'console-intro';
    const desc = document.createElement('p');
    desc.textContent = TAB_INFO[s.dataset.sec][2];
    intro.append(desc);
    s.prepend(intro);
  }

  const {layoutCompanions} = initPanelLayout(host, panel);

  const revealSelectedTab = () => {
    const selected = tabButtons.find(b => b.dataset.tab === currentTab);
    if (!selected || !panel.classList.contains('open')) return;
    const item = selected.getBoundingClientRect();
    const strip = tablist.getBoundingClientRect();
    const indicatorX = selected.offsetLeft + selected.offsetWidth / 2 - 14;
    const indicatorY = selected.offsetTop + selected.offsetHeight - 5;
    tablist.style.setProperty('--tab-indicator-x', indicatorX + 'px');
    tablist.style.setProperty('--tab-indicator-y', indicatorY + 'px');
    tablist.classList.add('indicator-ready');
    if (item.left < strip.left + 5) tablist.scrollLeft -= strip.left + 5 - item.left;
    else if (item.right > strip.right - 5) tablist.scrollLeft += item.right - strip.right + 5;
  };
  new ResizeObserver(revealSelectedTab).observe(tablist);

  const setTab = t => {
    if (!tabButtons.some(b => b.dataset.tab === t)) t = 'theme';
    const body = $('.body');
    if (currentTab) tabScroll.set(currentTab, body.scrollTop);
    currentTab = t;
    cfg.uiTab = t;
    save();
    for (const b of tabButtons) {
      const active = b.dataset.tab === t;
      b.classList.toggle('act', active);
      b.setAttribute('aria-selected', String(active));
      b.tabIndex = active ? 0 : -1;
      b.toggleAttribute('focusgroupstart', active);
    }
    for (const s of $$('.sec')) {
      const active = s.dataset.sec === t;
      s.classList.toggle('act', active);
      s.hidden = !active;
    }
    body.scrollTop = tabScroll.get(t) || 0;
    revealSelectedTab();
  };

  const togglePanel = on => {
    const open = on === undefined ? !panel.classList.contains('open') : on;
    panel.classList.toggle('open', open);
    $('#gear').setAttribute('aria-expanded', String(open));
    if (open) tabButtons.find(b => b.dataset.tab === currentTab)?.focus({preventScroll: true});
    else $('#gear').focus({preventScroll: true});
  };

  const consoleCtx = {
    host,
    root,
    panel,
    pill,
    tablist,
    $,
    $$,
    setTab,
    togglePanel,
    layoutCompanions,
    appendSectionHtml(tabId, html) {
      const sec = $(`.sec[data-sec="${tabId}"]`);
      if (sec) sec.insertAdjacentHTML('beforeend', html);
    },
    prependSectionAfterIntro(tabId, html) {
      const sec = $(`.sec[data-sec="${tabId}"]`);
      const intro = sec?.querySelector('.console-intro');
      if (intro) intro.insertAdjacentHTML('afterend', html);
      else if (sec) sec.insertAdjacentHTML('afterbegin', html);
    },
  };

  registerAction('console:toggle', togglePanel);
  registerAction('console:setTab', setTab);

  // Mount size controls BEFORE companion Escape listeners so Escape cancels drag first.
  mountConsoleSize(consoleCtx);

  // Let each feature populate its own section, companion panel, header button, and event bindings.
  mountFeatures(consoleCtx);

  // Group controls by H4 inside each tab section for responsive multi-column wide layout.
  for (const section of $$('.sec')) {
    let group;
    for (const child of [...section.children]) {
      if (child.classList.contains('console-intro')) continue;
      if (child.tagName === 'H4' || !group) {
        group = document.createElement('div');
        group.className = 'console-group';
        section.insertBefore(group, child);
      }
      group.append(child);
    }
  }
  // Keep source-first toggle leading the Text tab outside the first H4 group.
  const sourceToggle = $('[data-tg="sourceFirst"]');
  if (sourceToggle) $('.sec[data-sec="ocr"] .console-intro')?.after(sourceToggle);

  // Style buttons and ensure accessible names on standalone .fld rows.
  $$('.sm').forEach(b => b.classList.add('ui-btn', 'ui-btn-sm'));
  $$('.fld').forEach((row, index) => {
    const label = row.querySelector(':scope > span:first-child');
    if (!label || label.classList.contains('inl')) return;
    label.id ||= 'rc-field-label-' + index;
    row.querySelectorAll('input:not([type=checkbox]), select').forEach(input => {
      if (!input.hasAttribute('aria-label') && !input.hasAttribute('aria-labelledby')) {
        input.setAttribute('aria-labelledby', label.id);
      }
    });
  });

  // Paint initial ranges and update on input.
  $$('input[type=range]').forEach(paintRange);

  // Central config input dispatcher; features subscribe via 'console:settingChanged' hook.
  root.addEventListener('input', e => {
    paintRange(e.target);
    const t = e.target;
    const k = t.dataset && t.dataset.k;
    if (!k) return;
    if (t.type === 'checkbox') cfg[k] = t.checked;
    else if (t.type === 'range') cfg[k] = +t.value;
    else if (t.tagName === 'SELECT' && /^\d+$/.test(t.value)) cfg[k] = +t.value;
    else cfg[k] = t.value;

    runHook('console:settingInput', {key: k, target: t, root, $, $$});
    save();
    runAction('theme:apply');
    runAction('ocr:renderStatus');
    runHook('console:settingChanged', {key: k, target: t, root, $, $$});
  });

  $('#rk-reset')?.addEventListener('click', () => {
    if (!confirm('Đặt lại toàn bộ cài đặt về mặc định?')) return;
    resetConfig();
  });

  setTab(cfg.uiTab);
  tabButtons.forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
  tablist.addEventListener('keydown', e => {
    const index = tabButtons.indexOf(e.target);
    if (index < 0) return;
    const next = e.key === 'Home' ? 0
      : e.key === 'End' ? tabButtons.length - 1
      : e.key === 'ArrowRight' ? (index + 1) % tabButtons.length
      : e.key === 'ArrowLeft' ? (index + tabButtons.length - 1) % tabButtons.length
      : -1;
    if (next < 0) return;
    e.preventDefault();
    tabButtons[next].focus();
  });

  $('#gear')?.addEventListener('click', () => togglePanel());
  $('#rk-close')?.addEventListener('click', () => togglePanel(false));

  window.addEventListener('keydown', e => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyC') {
      e.preventDefault();
      togglePanel();
    } else if (
      e.key === 'Escape' &&
      panel.classList.contains('open') &&
      !document.querySelector('.rc-answer-host')?.shadowRoot?.querySelector('#ai-panel')?.matches(':popover-open')
    ) {
      togglePanel(false);
    }
  }, true);

  runAction('theme:applyDashboard');
  runHook('console:mounted', consoleCtx);
}

return { mountConsoleShell };
})();

// --- src/features/chat-ux/anti-block.js ---
const __m17 = (() => {
// Document-start anti-copy and anti-paste capture bypasses.
const { cfg } = __m1;

function initAntiBlock() {
  ['copy', 'cut', 'paste', 'contextmenu', 'selectstart', 'dragstart'].forEach(ev => {
    const key = ev === 'paste' ? 'antiPaste' : 'antiCopy';
    const stop = e => {
      if (cfg[key] !== false && !e.composedPath().some(n => n && n.id === 'rc-kit')) {
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener(ev, stop, true);
    document.addEventListener(ev, stop, true);
  });
}

return { initAntiBlock };
})();

// --- src/features/chat-ux/enter-send.js ---
const __m18 = (() => {
// Enter to send, Shift+Enter for newline (Text <textarea> and Math <math-field>).
const { cfg } = __m1;
const { log } = __m2;

const ENTER_SEL = 'textarea.w-md-editor-text-input, .w-chat-input textarea, .w-chat-input math-field';
const valueOf = t => String((t && t.value) || '');

function initEnterSend() {
  let enterHandledAt = 0;
  let enterHandledTarget = null;
  let enterAttempt = 0;

  function findSendTarget(t) {
    const scope = t.closest('.w-chat-input, .chat-window, .chat-popup') || t.parentElement;
    if (!scope) return null;
    const send = scope.querySelector('button.w-send-btn');
    if (send) return send;
    const items = [...scope.querySelectorAll('.exercise-intent-column__item, button[data-intent]')];
    if (!items.length) return null;
    const submit = items.find(b => b.getAttribute('data-intent') === 'SUBMIT_ANSWER') ||
      items.find(b => /^Nộp câu trả lời/i.test(b.getAttribute('aria-label') || b.textContent || ''));
    const active = items.find(b => b.classList.contains('is-active') || b.getAttribute('aria-pressed') === 'true');
    return cfg.exerciseIntent === 'submit' ? (submit || active) : (active || submit);
  }

  function onEnterKey(e) {
    const attempt = ++enterAttempt;
    enterHandledAt = 0;
    enterHandledTarget = null;
    if (!cfg.enterSend || e.key !== 'Enter') return;
    if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.isComposing || e.keyCode === 229) return;
    const t = e.target;
    if (!t || !t.matches || !t.matches(ENTER_SEL)) return;
    const requestedTarget = findSendTarget(t);
    const requestedDraft = valueOf(t);
    if (!requestedTarget) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    enterHandledAt = Date.now();
    enterHandledTarget = t;

    const trySend = n => {
      if (!cfg.enterSend || !t.isConnected || attempt !== enterAttempt || valueOf(t) !== requestedDraft) return;
      const btn = findSendTarget(t);
      if (btn !== requestedTarget) return;
      log('Enter → gửi', {
        mode: t.tagName.toLowerCase(),
        btn: btn ? (btn.getAttribute('aria-label') || btn.className).slice(0, 40) : null,
        disabled: !!(btn && btn.disabled),
        len: valueOf(t).length,
      });
      if (btn && !btn.disabled && btn.getAttribute('aria-disabled') !== 'true') btn.click();
      else if (n > 0 && valueOf(t).trim()) setTimeout(() => trySend(n - 1), 80);
    };
    trySend(4);
  }

  window.addEventListener('keydown', onEnterKey, true);
  window.addEventListener('input', e => { if (e.target?.matches?.(ENTER_SEL)) enterAttempt++; }, true);

  const swallowEnter = e => {
    if (cfg.enterSend && e.target === enterHandledTarget && !e.shiftKey && !e.isComposing && Date.now() - enterHandledAt < 200) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  window.addEventListener('keypress', e => { if (e.key === 'Enter') swallowEnter(e); }, true);
  window.addEventListener('beforeinput', e => {
    if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') swallowEnter(e);
  }, true);
}

return { initEnterSend };
})();

// --- src/features/chat-ux/image-copy.js ---
const __m19 = (() => {
// Cross-origin answer canvases cannot be copied by Chrome even when contextmenu
// is allowed. Place a temporary transparent original <img> overlay while hovered
// so Chrome's native Copy image targets the image, while forwarding clicks to zoom.
const { cfg } = __m1;

function initImageCopy() {
  let copyImage = null;
  const clearCopyImage = () => { copyImage?.remove(); copyImage = null; };

  window.addEventListener('mouseover', e => {
    const canvas = e.target;
    if (canvas === copyImage) return;
    if (cfg.antiCopy === false || !canvas?.matches?.('canvas[data-testid="chat-canvas-message"]')) {
      clearCopyImage();
      return;
    }
    const parent = canvas.parentElement;
    const src = RC.canvasImages.get(canvas);
    if (!src || !parent?.matches('[data-testid="chat-canvas-zoom-target"]')) return;
    if (copyImage?.previousElementSibling === canvas) return;
    clearCopyImage();
    const img = document.createElement('img');
    img.dataset.rcCopyImage = '';
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    img.draggable = false;
    img.src = src;
    img.style.cssText = `position:absolute!important;left:${canvas.offsetLeft}px!important;top:${canvas.offsetTop}px!important;width:${canvas.clientWidth}px!important;height:${canvas.clientHeight}px!important;max-width:none!important;margin:0!important;padding:0!important;border:0!important;opacity:0!important;pointer-events:auto!important;cursor:zoom-in`;
    img.addEventListener('click', event => {
      event.stopPropagation();
      clearCopyImage();
      canvas.click();
    });
    img.addEventListener('mouseleave', clearCopyImage);
    img.addEventListener('error', clearCopyImage, {once: true});
    canvas.after(img);
    copyImage = img;
  }, true);

  window.addEventListener('resize', clearCopyImage);
  window.addEventListener('blur', clearCopyImage);
}

return { initImageCopy };
})();

// --- src/features/chat-ux/index.js ---
const __m4 = (() => {
// Chat UX feature: anti-copy/paste bypass, Enter-to-send, and answer image-copy.
const { cfg } = __m1;
const { tgHtml } = __m2;
const { initAntiBlock } = __m17;
const { initEnterSend } = __m18;
const { initImageCopy } = __m19;

function initChatUxEarly() {
  initAntiBlock();
}

function initChatUxRuntime() {
  initImageCopy();
  initEnterSend();
}

function mountChatUxUI({appendSectionHtml}) {
  const html = `
        <h4>Chặn của trang</h4>
        ${tgHtml(['antiPaste', 'Cho phép dán (Ctrl+V)', 'Gỡ chặn anti-paste của trang'], cfg)}
        ${tgHtml(['antiCopy', 'Cho phép copy / chuột phải / chọn chữ', 'Gỡ chặn anti-copy của trang'], cfg)}
        <h4 class="mt">Chat</h4>
        ${tgHtml(['enterSend', 'Enter để gửi', 'Shift+Enter xuống dòng'], cfg)}
        <div class="fld mt"><span>Chế độ bài tập: Enter =</span>
          <select data-k="exerciseIntent"><option value="active" ${cfg.exerciseIntent !== 'submit' ? 'selected' : ''}>nút đang chọn</option><option value="submit" ${cfg.exerciseIntent === 'submit' ? 'selected' : ''}>Nộp câu trả lời</option></select></div>`;
  appendSectionHtml('feat', html);
}

return { initChatUxEarly, initChatUxRuntime, mountChatUxUI };
})();

// --- src/features/theme/presets.js ---
const __m20 = (() => {
// Theme presets, Discord light palette, and editable color swatch metadata.

const DISCORD_LIGHT = {
  primary: '#50565f',
  userBubble: '#e3e5e8',
  botBubble: '#f8f9f9',
  msgBg: '#f8f9f9',
  chatBg: '#c8ccd0',
  panelBg: '#e3e5e8',
  pageBg: '#f8f9f9',
};

const DISCORD_DARK = {
  primary: '#40444b',
  userBubble: '#40444b',
  botBubble: '#2f3136',
  msgBg: '#2f3136',
  chatBg: '#292b2f',
  panelBg: '#292b2f',
  pageBg: '#202225',
};

function isDiscordPalette(palette) {
  return Boolean(
    palette && Object.entries(DISCORD_DARK).every(([key, value]) => palette[key]?.toLowerCase() === value)
  );
}

const COLOR_KEYS = [
  ['dashboardBg', 'Nền bảng điều khiển'],
  ['consolePrimary', 'Màu chính · bảng điều khiển'],
  ['consoleSecondary', 'Màu phụ · bảng điều khiển'],
  ['primary', 'Màu chủ đạo'],
  ['userBubble', 'Tin của bạn'],
  ['botBubble', 'Tin của bot'],
  ['msgBg', 'Nền tin nhắn'],
  ['chatBg', 'Viền khung chat'],
  ['panelBg', 'Nền panel'],
  ['pageBg', 'Nền trang'],
];

const PRESETS = [
  {n: 'Discord', c: {...DISCORD_DARK}},
  {n: 'Mặc định', c: {primary: '#2563eb', userBubble: '#dbeafe', botBubble: '#ffffff', msgBg: '#ffffff', chatBg: '#f8fafc', panelBg: '#ffffff', pageBg: '#ffffff'}},
  {n: 'Tím', c: {primary: '#6366f1', userBubble: '#312e81', botBubble: '#1e293b', msgBg: '#0f172a', chatBg: '#334155', panelBg: '#1e293b', pageBg: '#0b1120'}},
  {n: 'Hồng', c: {primary: '#db2777', userBubble: '#fce7f3', botBubble: '#fdf2f8', msgBg: '#fff1f7', chatBg: '#9d174d', panelBg: '#fbcfe8', pageBg: '#f9a8d4'}},
  {n: 'Rừng', c: {primary: '#16a34a', userBubble: '#dcfce7', botBubble: '#f0fdf4', msgBg: '#f7fee7', chatBg: '#14532d', panelBg: '#d1fae5', pageBg: '#a7f3d0'}},
  {n: 'Hoàng hôn', c: {primary: '#ea580c', userBubble: '#ffedd5', botBubble: '#fff7ed', msgBg: '#fffbeb', chatBg: '#7c2d12', panelBg: '#fed7aa', pageBg: '#fdba74'}},
];

return { DISCORD_LIGHT, DISCORD_DARK, isDiscordPalette, COLOR_KEYS, PRESETS };
})();

// --- src/core/utils/color.js ---
const __m25 = (() => {
// Pure color conversion and image palette helpers shared by core and features.

function textColorFor(bg) {
  const m = /^#([0-9a-f]{6})$/i.exec(bg || '');
  if (!m) return '';
  const n = parseInt(m[1], 16);
  const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum < 140 ? '#ffffff' : '#1f2937';
}

function hexToRgb(h) {
  const m = /^#([0-9a-f]{6})$/i.exec(h || '');
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  if (!A || !B) return a;
  return '#' + A.map((v, i) => Math.round(v * (1 - t) + B[i] * t).toString(16).padStart(2, '0')).join('');
}

function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}

function hsl2hex(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(1, s));
  l = Math.max(0, Math.min(1, l));
  const k = n => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join('');
}

function paletteFromPixels(px) {
  const bins = new Map();
  let lumSum = 0, n = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 128) continue;
    const r = px[i], g = px[i + 1], b = px[i + 2];
    lumSum += 0.299 * r + 0.587 * g + 0.114 * b;
    n++;
    const key = (r >> 4) << 8 | (g >> 4) << 4 | (b >> 4);
    const e = bins.get(key) || {c: 0, r: 0, g: 0, b: 0};
    e.c++; e.r += r; e.g += g; e.b += b;
    bins.set(key, e);
  }
  if (!n) return null;
  let dom = null, acc = null, domC = -1, accScore = -1;
  bins.forEach(e => {
    const [h, s, l] = rgb2hsl(e.r / e.c, e.g / e.c, e.b / e.c);
    e.h = h; e.s = s; e.l = l;
    if (e.c > domC) { domC = e.c; dom = e; }
    const sc = e.c * s * (1 - Math.abs(2 * l - 1) * 0.8);
    if (s > 0.15 && sc > accScore) { accScore = sc; acc = e; }
  });
  const light = lumSum / n / 255 > 0.5;
  const base = dom, ac = acc || dom;
  const H = base.h, S = Math.min(0.75, Math.max(0.25, base.s));
  const pH = ac.h, pS = Math.min(0.85, Math.max(0.5, ac.s));
  if (light) {
    return {
      primary: hsl2hex(pH, pS, 0.45),
      userBubble: hsl2hex(pH, pS * 0.8, 0.88),
      botBubble: hsl2hex(H, S * 0.35, 0.98),
      msgBg: hsl2hex(H, S * 0.5, 0.94),
      chatBg: hsl2hex(H, S * 0.7, 0.32),
      panelBg: hsl2hex(H, S * 0.55, 0.86),
      pageBg: hsl2hex(H, S * 0.6, 0.78),
    };
  }
  return {
    primary: hsl2hex(pH, pS, 0.62),
    userBubble: hsl2hex(pH, pS * 0.6, 0.28),
    botBubble: hsl2hex(H, S * 0.5, 0.19),
    msgBg: hsl2hex(H, S * 0.5, 0.13),
    chatBg: hsl2hex(H, S * 0.55, 0.38),
    panelBg: hsl2hex(H, S * 0.5, 0.16),
    pageBg: hsl2hex(H, S * 0.55, 0.09),
  };
}

return { textColorFor, hexToRgb, mix, rgb2hsl, hsl2hex, paletteFromPixels };
})();

// --- src/features/theme/palette-mode.js ---
const __m21 = (() => {
// Dark / Light / Auto-by-time palette mode switching and console dashboard theming.
const { cfg, DEFAULTS, save } = __m1;
const { hexToRgb, mix, rgb2hsl, hsl2hex } = __m25;
const { DISCORD_LIGHT, isDiscordPalette } = __m20;

let appliedThemeMode = null;

function effectiveThemeMode() {
  if (cfg.imageThemeMode === 'auto') {
    const hour = new Date().getHours();
    return hour >= 7 && hour < 19 ? 'light' : 'dark';
  }
  return cfg.imageThemeMode === 'light' ? 'light' : 'dark';
}

function imagePaletteMode(palette, mode) {
  const light = mode === 'light';
  const levels = light
    ? {primary: 0.38, userBubble: 0.88, botBubble: 0.98, msgBg: 0.94, chatBg: 0.90, panelBg: 0.86, pageBg: 0.78}
    : {primary: 0.62, userBubble: 0.28, botBubble: 0.19, msgBg: 0.13, chatBg: 0.18, panelBg: 0.16, pageBg: 0.09};
  return Object.fromEntries(Object.entries(levels).map(([key, level]) => {
    const [h, s] = rgb2hsl(...hexToRgb(palette[key]));
    return [key, hsl2hex(h, s, level)];
  }));
}

function syncThemeMode(force = false) {
  const mode = effectiveThemeMode();
  if (
    force ||
    (appliedThemeMode === null && mode === 'light' && isDiscordPalette(cfg.themeBasePalette)) ||
    (appliedThemeMode !== mode && (appliedThemeMode !== null || cfg.imageThemeMode === 'auto'))
  ) {
    if (!cfg.themeBasePalette) {
      cfg.themeBasePalette = Object.fromEntries(
        ['primary', 'userBubble', 'botBubble', 'msgBg', 'chatBg', 'panelBg', 'pageBg'].map(k => [k, cfg[k]])
      );
    }
    const palette = mode === 'light' && isDiscordPalette(cfg.themeBasePalette)
      ? {...DISCORD_LIGHT}
      : imagePaletteMode(cfg.themeBasePalette, mode);
    Object.assign(cfg, palette, {dashboardBg: palette.panelBg});
    cfg.autoFor = '';
    save();
  }
  appliedThemeMode = mode;
}

function checkThemeClock(onModeChanged) {
  if (cfg.imageThemeMode === 'auto' && appliedThemeMode !== effectiveThemeMode()) {
    onModeChanged();
  }
}

function applyDashboardTheme() {
  const wrapper = document.getElementById('rc-kit')?.shadowRoot?.querySelector('.w');
  if (!wrapper) return;
  const seed = /^#[\da-f]{6}$/i.test(cfg.dashboardBg || '') ? cfg.dashboardBg : DEFAULTS.dashboardBg;
  const [h, s, l] = rgb2hsl(...hexToRgb(seed));
  const light = effectiveThemeMode() === 'light';
  const bg = hsl2hex(h, Math.min(s, 0.45), light ? Math.max(0.90, Math.min(l, 0.97)) : Math.max(0.07, Math.min(l, 0.18)));
  const accentColor = value => {
    const [hue, sat] = rgb2hsl(...hexToRgb(value));
    return hsl2hex(hue, Math.max(0.5, Math.min(sat, 0.85)), light ? 0.38 : 0.76);
  };
  const accent = accentColor(cfg.consolePrimary || '#78a6ff');
  const fg = light ? '#172033' : '#f1f5f9';
  const values = {
    '--bg': bg,
    '--fg': fg,
    '--mut': mix(bg, fg, 0.72),
    '--line': mix(bg, fg, 0.22),
    '--chip': mix(bg, fg, 0.10),
    '--acc': accent,
    '--secondary': accentColor(cfg.consoleSecondary || '#b6a0ff'),
    '--surface': mix(bg, fg, 0.035),
    '--switch-off': mix(bg, accent, 0.22),
    '--switch-knob': fg,
    '--switch-on-knob': bg,
    '--shadow': '0 12px 40px rgba(0,0,0,.55)',
  };
  for (const [key, value] of Object.entries(values)) wrapper.style.setProperty(key, value);
  wrapper.style.colorScheme = light ? 'light' : 'dark';
  wrapper.querySelectorAll('[data-theme-mode]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.themeMode === cfg.imageThemeMode));
  });
  wrapper.querySelectorAll('input[type="color"][data-k]').forEach(input => {
    if (cfg[input.dataset.k]) input.value = cfg[input.dataset.k];
  });
  wrapper.querySelectorAll('[data-theme-key]').forEach(swatch => {
    const key = swatch.dataset.themeKey;
    const palette = imagePaletteMode(
      Object.fromEntries(['primary', 'userBubble', 'botBubble', 'msgBg', 'chatBg', 'panelBg', 'pageBg'].map(k => [k, swatch.dataset.c])),
      effectiveThemeMode()
    );
    swatch.style.background = light && swatch.closest('[data-pre]')?.dataset.pre === '0'
      ? DISCORD_LIGHT[key]
      : palette[key];
  });
  for (const [key, min, max, fallback, variable] of [
    ['consoleWidth', 320, 560, 380, '--console-width'],
    ['consoleHeight', 420, 820, 620, '--console-height'],
  ]) {
    const value = Number.isFinite(cfg[key]) ? Math.max(min, Math.min(max, cfg[key])) : fallback;
    wrapper.style.setProperty(variable, value + 'px');
    const input = wrapper.querySelector('[data-k="' + key + '"]');
    if (input) {
      input.value = value;
      input.style.setProperty('--fill', 100 * (value - min) / (max - min) + '%');
    }
    const output = wrapper.querySelector('[data-size-output="' + key + '"]');
    if (output) output.textContent = value + ' px';
  }
}

return { effectiveThemeMode, imagePaletteMode, syncThemeMode, checkThemeClock, applyDashboardTheme };
})();

// --- src/features/theme/wallpaper.js ---
const __m22 = (() => {
// Image/video wallpaper fetching, video poster extraction, <video> playback,
// and Rust/JS automatic palette derivation from background images.
const { cfg, save } = __m1;
const { paletteFromPixels } = __m25;
const { log, toast } = __m2;
const { effectiveThemeMode, imagePaletteMode } = __m21;

const VID_KEY = 'chatKitBgVid';
const VID_LOCAL = 'rc-vid:local';
const VID_MAX = 14 * 1024 * 1024;

const bgCache = {};
const bgVid = {};

let syncInputsCallback = null;
function setSyncInputs(fn) {
  syncInputsCallback = fn;
}

const isVideoRef = u =>
  u === VID_LOCAL || /^data:video\//i.test(u) || /\.(mp4|m4v|webm|ogv|mov)(\?|#|$)/i.test(u);

function dataUrlToBlob(d) {
  const m = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(d);
  if (!m) throw new Error('data URL không hợp lệ');
  const bin = m[2] ? atob(m[3]) : decodeURIComponent(m[3]);
  const a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], {type: m[1] || 'application/octet-stream'});
}

function posterOf(blob, done) {
  const url = URL.createObjectURL(blob);
  const v = document.createElement('video');
  v.muted = true;
  v.preload = 'auto';
  v.playsInline = true;
  let fin = false;
  const out = r => { if (fin) return; fin = true; done(r, url); };
  v.onloadeddata = () => { try { v.currentTime = Math.min(0.1, (v.duration || 1) / 2); } catch (e) { grab(); } };
  v.onseeked = grab;
  function grab() {
    try {
      const w = Math.min(960, v.videoWidth || 960);
      const h = Math.round(w * (v.videoHeight || 540) / (v.videoWidth || 960));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      c.getContext('2d').drawImage(v, 0, 0, w, h);
      out(c.toDataURL('image/jpeg', 0.85));
    } catch (e) {
      out('');
    }
  }
  v.onerror = () => out('');
  setTimeout(() => out(''), 20000);
  v.src = url;
}

function bgSrc(u, onReady) {
  if (!u) return '';
  if (u === VID_LOCAL) {
    if (bgCache[u] === undefined) {
      bgCache[u] = null;
      try {
        const d = GM_getValue(VID_KEY, '');
        if (!d) { bgCache[u] = ''; return ''; }
        posterOf(dataUrlToBlob(d), (po, url) => {
          bgCache[u] = po;
          bgVid[u] = url;
          onReady();
        });
      } catch (e) {
        bgCache[u] = '';
        log('⚠ video nền:', e);
      }
    }
    return bgCache[u] || '';
  }
  if (/^data:video\//i.test(u)) return '';
  if (/^(data|blob):/i.test(u)) return u;
  if (bgCache[u]) return bgCache[u];
  if (bgCache[u] === undefined) {
    bgCache[u] = null;
    try {
      GM_xmlhttpRequest({
        method: 'GET',
        url: u,
        responseType: 'blob',
        onload: r => {
          const t = (r.response && r.response.type) || '';
          const good = r.status >= 200 && r.status < 300 && r.response;
          const vid = good && (/^video\//i.test(t) || (!/^image\//i.test(t) && isVideoRef(u)));
          const img = good && (/^image\//i.test(t) || (!vid && /\.(gif|webp|png|jpe?g|avif|bmp)(\?|#|$)/i.test(u) && !/^text\//i.test(t)));
          if (!vid && !img) { bgCache[u] = ''; toast('❌ Link không phải ảnh/video hợp lệ'); return; }
          if (vid) {
            if (r.response.size > 60 * 1024 * 1024) { bgCache[u] = ''; toast('❌ Video quá nặng (>60MB)'); return; }
            posterOf(r.response, (po, url) => {
              if (!po) { bgCache[u] = ''; toast('❌ Không đọc được video (định dạng/codec không hỗ trợ?)'); return; }
              bgCache[u] = po;
              bgVid[u] = url;
              onReady();
            });
            return;
          }
          const fr = new FileReader();
          fr.onload = () => { bgCache[u] = fr.result; onReady(); };
          fr.readAsDataURL(r.response);
        },
        onerror: () => { bgCache[u] = ''; toast('❌ Không tải được ảnh/video nền'); },
      });
    } catch (e) {
      bgCache[u] = '';
    }
  }
  return '';
}

let vidEl = null;
let vidWarned = false;

function ensureBgVideo() {
  const url = cfg.bgImage ? (bgVid[cfg.bgImage] || '') : '';
  const host = url ? document.querySelector(cfg.glass ? '.chat-overlay' : '.chat-popup') : null;
  if (!url || !host) {
    if (vidEl) {
      try { vidEl.pause(); } catch (e) {}
      vidEl.remove();
      vidEl = null;
    }
    return;
  }
  if (!vidEl) {
    vidEl = document.createElement('video');
    vidEl.className = 'rc-bgvid';
    vidEl.muted = true;
    vidEl.setAttribute('muted', '');
    vidEl.loop = true;
    vidEl.autoplay = true;
    vidEl.playsInline = true;
    vidEl.disablePictureInPicture = true;
    vidEl.setAttribute('aria-hidden', 'true');
    vidEl.tabIndex = -1;
    vidEl.onerror = () => {
      if (!vidWarned) {
        vidWarned = true;
        toast('⚠ Trang chặn phát video nền → dùng khung hình đầu làm ảnh nền');
      }
      try { vidEl.remove(); } catch (e) {}
      vidEl = null;
    };
  }
  if (vidEl.dataset.src !== url) { vidEl.dataset.src = url; vidEl.src = url; }
  if (vidEl.parentElement !== host) host.insertBefore(vidEl, host.firstChild);
  if (vidEl.paused && !vidEl.error) {
    const pr = vidEl.play();
    if (pr && pr.catch) pr.catch(() => {});
  }
}

function autoThemeFrom(src, force, onApplied) {
  const requestedMode = effectiveThemeMode();
  const key = requestedMode + ':' + String(src.length) + ':' + src.slice(-40);
  if (!force && cfg.autoFor === key) return;
  const im = new Image();
  const requestedBg = cfg.bgImage;
  im.onload = async () => {
    try {
      const c = document.createElement('canvas');
      c.width = c.height = 48;
      const x = c.getContext('2d', {willReadFrequently: true});
      x.drawImage(im, 0, 0, 48, 48);
      const pixels = x.getImageData(0, 0, 48, 48).data;
      let pal;
      try {
        pal = await RC.palette(pixels);
      } catch (e) {
        RC.paletteBackend = 'javascript';
        pal = paletteFromPixels(pixels);
      }
      if ((!force && !cfg.autoTheme) || cfg.bgImage !== requestedBg || effectiveThemeMode() !== requestedMode) return;
      if (!pal) return;
      cfg.themeBasePalette = {...pal};
      pal = imagePaletteMode(pal, requestedMode);
      Object.assign(cfg, pal, {dashboardBg: pal.panelBg});
      cfg.autoFor = key;
      save();
      onApplied();
      if (syncInputsCallback) syncInputsCallback();
      toast('🪄 Đã phối màu theme theo ảnh nền');
    } catch (e) {
      log('⚠ phối màu lỗi:', e);
    }
  };
  im.onerror = () => toast('❌ Không đọc được ảnh nền để lấy màu');
  im.src = src;
}

return { VID_KEY, VID_LOCAL, VID_MAX, bgCache, bgVid, setSyncInputs, isVideoRef, bgSrc, ensureBgVideo, autoThemeFrom };
})();

// --- src/features/theme/page-stylesheet.js ---
const __m23 = (() => {
// CSP-safe adopted stylesheet generator for EduNext chat, sidebar, MUI/AntD, and glass mode.
const { cfg } = __m1;
const { textColorFor, hexToRgb, mix } = __m25;
const { runHook } = __m14;
const { effectiveThemeMode, syncThemeMode, applyDashboardTheme } = __m21;
const { bgSrc, bgVid, autoThemeFrom } = __m22;

let styleEl = null;

function applyTheme() {
  syncThemeMode();
  applyDashboardTheme();

  const host = document.head || document.documentElement;
  if (!host) {
    document.addEventListener('DOMContentLoaded', applyTheme, {once: true});
    return;
  }
  if (!styleEl || !styleEl.isConnected) {
    styleEl = document.getElementById('rc-kit-style') || document.createElement('style');
    styleEl.id = 'rc-kit-style';
    host.appendChild(styleEl);
  }

  const p = cfg.primary;
  const u = cfg.userBubble;
  const b = cfg.botBubble;
  const bg = cfg.chatBg;
  const mb = cfg.msgBg;
  const uc = textColorFor(u);
  const bc = textColorFor(b);
  const font = cfg.fontFamily ? cfg.fontFamily.replace(/["';<>{}]/g, '') : '';
  const imgRaw = bgSrc(cfg.bgImage || '', applyTheme);
  const img = imgRaw.replace(/['"\\]/g, '');
  if (imgRaw && cfg.autoTheme) setTimeout(() => autoThemeFrom(imgRaw, false, applyTheme), 0);
  const metaColor = textColorFor(mb) === '#ffffff' ? '#cbd5e1' : '#6b7280';

  const extraCss = runHook('theme:pageCss').filter(Boolean).join('\n');

  let css = `
            :root { color-scheme:${effectiveThemeMode()}; }
            .chat-messages, .message-container, .message-container *:not(canvas):not(button),
            .w-md-editor-text-input { -webkit-user-select:text !important; user-select:text !important; }
${extraCss}`;

  if (p) {
    css += `
            .w-header-new-btn, .ant-btn-primary, .ant-btn-color-primary.ant-btn-variant-solid,
            .w-send-btn:not([disabled]) { background-color:${p} !important; border-color:${p} !important; }
            .chat-window a, .chat-popup a { color:${textColorFor(mb) === '#ffffff' ? mix(p, '#ffffff', 0.5) : p} !important; }`;
  }

  if (u) {
    css += `
            .message-container.message-user { background:${u} !important; ${uc ? `color:${uc} !important;` : ''} }
            .message-container.message-user :is(p, span, li, td, th, strong, em, code, a) { background:transparent !important; ${uc ? `color:${uc} !important;` : ''} }`;
  }
  if (b) {
    css += `
            .message-container.message-assistant { background:${b} !important; ${bc ? `color:${bc} !important;` : ''} }`;
  }

  if (bg) css += `.chat-window, .chat-popup { background-color:${bg} !important; }`;

  if (img) {
    css += `.chat-body, .chat-content, .chat-window { background:transparent !important; }`;
    if (cfg.bgBlur > 0) {
      css += `
                    .chat-popup::before { content:''; position:absolute; inset:-30px; z-index:0; pointer-events:none;
                        background:url('${img}') center/cover no-repeat; filter:blur(${cfg.bgBlur}px);
                        clip-path:inset(30px); }
                    .chat-popup > .chat-window { position:relative; z-index:1; }`;
    } else {
      css += `.chat-popup { background-image:url('${img}') !important; background-size:cover !important; background-position:center !important; }`;
    }
  } else if (mb) {
    css += `.chat-body, .chat-content { background-color:${mb} !important; }`;
  }

  if (img && cfg.bgImage && bgVid[cfg.bgImage]) {
    const vb = Math.max(0, +cfg.bgBlur || 0);
    css += `
            .rc-bgvid { position:absolute; inset:${cfg.glass ? -vb * 2 : 0}px; width:calc(100% + ${cfg.glass ? vb * 4 : 0}px); height:calc(100% + ${cfg.glass ? vb * 4 : 0}px);
                object-fit:cover; pointer-events:none; border-radius:inherit; ${vb ? `filter:blur(${vb}px);` : ''} z-index:${cfg.glass ? -1 : 0}; }
            .chat-popup > .chat-window { position:relative; z-index:1; }`;
  }

  css += `.message-timestamp, .message-meta-row { color:${metaColor} !important; opacity:1 !important; }`;

  css += `
            .message-container p, .message-container li, .message-container td, .message-container th,
            .rc-ocr-body, .w-chat-input textarea {
                font-size:${cfg.fontSize}px !important;
                ${font ? `font-family:${font}, sans-serif !important;` : ''}
            }`;

  const panel = cfg.panelBg;
  const pgBg = cfg.pageBg;
  const pc = textColorFor(panel) || '#1f2937';
  const pgc = textColorFor(pgBg) || '#1f2937';
  const pt = textColorFor(p) || '#ffffff';
  const panel2 = mix(panel, pc, 0.05);
  const line = mix(panel, pc, 0.18);
  const faint = mix(panel, pc, 0.55);
  const pgFaint = mix(pgBg, pgc, 0.55);
  const pgPanel = mix(pgBg, pgc, 0.04);
  const actBg = mix(panel, p, 0.14);
  const disBtn = mix(panel, p, 0.45);

  css += `
            html body .w-actions-dropdown.ant-dropdown-menu { background:${panel} !important; color:${pc} !important; }
            html body .w-actions-dropdown .ant-dropdown-menu-item,
            html body .w-actions-dropdown .ant-dropdown-menu-item :is(span, a, svg) { color:${pc} !important; }
            html body .w-actions-dropdown .ant-dropdown-menu-item-group-title,
            html body .w-actions-dropdown .ant-dropdown-menu-item-disabled,
            html body .w-actions-dropdown .ant-dropdown-menu-item-disabled :is(span, a, svg) { color:${mix(panel, pc, 0.72)} !important; }
            html body .w-actions-dropdown .ant-dropdown-menu-item:not(.ant-dropdown-menu-item-disabled):is(:hover, :focus-visible, .ant-dropdown-menu-item-active) { background:${line} !important; }
        `;

  const accTxt = pc === '#ffffff' ? mix(p, '#ffffff', 0.55) : mix(p, '#000000', 0.25);
  const TEXT = ':where(*:not(svg):not(svg *))';

  css += `
            .chat-overlay { background-color:${pgBg} !important; }
            #lesson-sidebar, .w-chat-header, .chat-footer, .w-chat-input { background-color:${panel} !important; border-color:${line} !important; }
            .w-chat-input__card, .w-chat-input__intent-panel { background-color:${panel2} !important; border-color:${line} !important; }
            .w-chat-input .exercise-intent-column__item { background:transparent !important; border-color:transparent !important; }
            .w-chat-input .exercise-intent-column__button { background:var(--intent-background, #e8efff) !important; border-color:transparent !important; }
            .w-chat-input .exercise-intent-column__button,
            .w-chat-input .exercise-intent-column__button :is(span, svg) { color:var(--intent-color, #2563eb) !important; }
            .w-chat-input .exercise-intent-column__item:not(:disabled):is(:hover, :focus-visible, .is-active, [aria-pressed="true"]) { background:${actBg} !important; border-color:${p} !important; }
            .w-chat-input .exercise-intent-column__item:focus-visible { outline:2px solid ${p} !important; outline-offset:2px; }
            .w-chat-input .exercise-intent-column__item:disabled { opacity:0.5; }
            .w-lesson-item, .w-sidebar-btn, .w-filter-badge, .w-chat-input__tabs, .w-chat-header__tools,
            .message-font-size-button { background-color:${panel2} !important; border-color:${line} !important; }
            .w-lesson-item__index { background-color:${line} !important; }
            :where(.w-chat-header, .chat-footer, .w-chat-input) ${TEXT} { color:${pc} !important; }
            #lesson-sidebar *:not(svg):not(svg *) { color:${pc} !important; }
            #lesson-sidebar > div:first-child { background-color:${panel} !important; border-color:${line} !important; }
            #lesson-sidebar [class*="bg-gray"], #lesson-sidebar [class*="bg-white"] { background-color:${panel2} !important; border-color:${line} !important; }
            .chat-disclaimer, .chat-footer-meta, .chat-context-path { color:${faint} !important; }
            .w-chat-input textarea::placeholder { color:${faint} !important; opacity:1 !important; }
            .w-header-new-btn, .w-send-btn:not([disabled]), .w-segment--active,
            #lesson-sidebar .w-lesson-item--active .w-lesson-item__index,
            .ant-btn-primary, .ant-btn-color-primary.ant-btn-variant-solid
                { background-color:${p} !important; border-color:${p} !important; color:${pt} !important; }
            .w-send-btn[disabled] { background-color:${disBtn} !important; border-color:${disBtn} !important; color:${pt} !important; }
            #lesson-sidebar .w-lesson-item--active { background-color:${actBg} !important; border-color:${p} !important; }
            .w-chat-input__card:focus-within { border-color:${p} !important; }`;

  if (cfg.siteWide) {
    const rgb = (hexToRgb(p) || [37, 99, 235]).join(',');
    css += `
            :root { --bs-primary:${p}; --bs-primary-rgb:${rgb}; }
            html body .prj-header__title,
            html body .MuiTypography-root { color:${pgc} !important; }
            html body .prj-header__subtitle { color:${pgFaint} !important; }
            html body .MuiBox-root:has(.MuiPaper-root) { background-color:${pgBg} !important; color:${pgc} !important; }
            html body .MuiPaper-root .MuiTypography-root,
            html body .MuiPaper-root .MuiTableCell-root { color:${pc} !important; }
            html body .MuiTableCell-head,
            html body .table-header { background-color:${panel2} !important; color:${pc} !important; border-color:${line} !important; }
            html body :is(.MuiTableCell-head, .table-header) .MuiTypography-root { color:${pc} !important; }
            html body .MuiMenu-paper,
            html body .MuiMenu-paper :is(.MuiMenuItem-root, .MuiTypography-root, .MuiListItemText-root, .MuiListItemIcon-root),
            html body .MuiMenu-paper .MuiMenuItem-root :is(span, b, strong, a, svg) { color:${pc} !important; }
            html body .MuiMenu-paper .MuiMenuItem-root:not(.Mui-disabled):is(:hover, :focus-visible, .Mui-focusVisible, .Mui-selected) { background:${actBg} !important; }
            html body .MuiMenu-paper :is(hr, .MuiDivider-root) { border-color:${line} !important; }
            html, body { background-color:${pgBg} !important; color:${pgc} !important; }
            .left-navigation { box-shadow:none !important; background-color:${pgBg} !important; border-color:${line} !important; }
            html body .left-navigation .ps-menu-button,
            html body .left-navigation .ps-menu-button :is(span, a, svg) { color:${pgc} !important; }
            html body .left-navigation .ps-menu-button:is(:hover, :focus-visible, [aria-expanded="true"]),
            html body .left-navigation .ps-menu-button:is(:hover, :focus-visible, [aria-expanded="true"]) :is(span, a, svg) { color:${pgc} !important; }
            html body .left-navigation .ps-menu-button:is(:hover, :focus-visible, [aria-expanded="true"]) { background:${mix(pgBg, p, 0.18)} !important; }
            .cl-card, .cl-semester-nav, .cl-toolbar__search-input, .cl-header__right button,
            .MuiPaper-root, .dropdown-menu, .modal-content, .ant-modal-content, .ant-card, .ant-dropdown-menu
                { background:${panel} !important; background-color:${panel} !important; border-color:${line} !important; }
            .cl-card__footer, .MuiTabs-root.edu-tabs-header, .cl-card__arrow, .cl-card__badge, .cl-card__chat-btn
                { background-color:${panel2} !important; border-color:${line} !important; }
            .MuiTabs-indicator { background-color:${panel} !important; }
            .homepage-left-container { background-color:${pgPanel} !important; }
            .cl-semester-nav__header { background-color:${panel} !important; border-color:${line} !important; }
            .cl-semester-nav__count { background:${panel2} !important; color:${faint} !important; }
            .cl-header__right button, .cl-header__right button * { color:${pc} !important; }
            html body .homepage-left-container .edu-tabs .edu-tabs-header.MuiTabs-root .MuiTabs-indicator
                { background:${panel} !important; background-color:${panel} !important; }
            html body .homepage-left-container .edu-tabs .edu-tabs-header.MuiTabs-root .MuiTab-root { color:${faint} !important; }
            html body .homepage-left-container .edu-tabs .edu-tabs-header.MuiTabs-root .MuiTab-root.Mui-selected { color:${pc} !important; }
            .cl-notice { background-color:${actBg} !important; border-color:${line} !important; color:${accTxt} !important; }
            .cl-card__icon { background-color:${actBg} !important; color:${accTxt} !important; }
            .cl-semester-nav__item--active { background:${p} !important; }
            .cl-semester-nav__item--active, .cl-semester-nav__item--active * { color:${pt} !important; }
            :where(.cl-card, .cl-semester-nav, .cl-header__right button, .MuiTabs-root) ${TEXT} { color:${pc} !important; }
            :where(.cl-header, .cl-toolbar) ${TEXT} { color:${pgc} !important; }
            .cl-header__greeting { color:${pgFaint} !important; }
            .cl-semester-nav__group-title, .cl-card__meta, .MuiTab-root:not(.Mui-selected) { color:${faint} !important; }
            .cl-notice, .cl-notice * { color:${accTxt} !important; }
            .cl-card__icon, .cl-card__icon * { color:${accTxt} !important; }
            .cl-toolbar__search-input::placeholder { color:${faint} !important; }`;
  }

  if (cfg.glass && img) {
    const A = Math.min(0.95, Math.max(0.1, (+cfg.glassAlpha || 55) / 100));
    const BL = Math.max(0, +cfg.glassBlur || 0);
    const rgba = (hex, a) => 'rgba(' + (hexToRgb(hex) || [255, 255, 255]).join(',') + ',' + a.toFixed(2) + ')';
    const outer = rgba(panel, A);
    const inner = rgba(panel2, Math.min(0.95, A + 0.12));
    const bub = hex => rgba(hex, Math.min(0.95, A + 0.2));
    const blurCss = `backdrop-filter:blur(${BL}px) saturate(1.3) !important; -webkit-backdrop-filter:blur(${BL}px) saturate(1.3) !important;`;
    const bb = Math.max(0, +cfg.bgBlur || 0);
    css += `
            html body .chat-overlay { background:#000 !important; isolation:isolate; overflow:hidden; }
            html body .chat-overlay::before { content:''; position:absolute; inset:${-bb * 2}px; z-index:-1; pointer-events:none;
                background:url('${img}') center/cover no-repeat; ${bb ? `filter:blur(${bb}px);` : ''} }
            html body .chat-popup, html body #lesson-sidebar
                { background:${outer} !important; background-image:none !important; ${blurCss} }
            html body .chat-popup::before { content:none !important; display:none !important; }
            html body .chat-window, html body .chat-body, html body .chat-content, html body .chat-messages { background:transparent !important; }
            html body #lesson-sidebar > div:first-child, html body .w-chat-header, html body .chat-footer, html body .w-chat-input
                { background:${rgba(panel, Math.max(0.1, A - 0.2))} !important; }
            html body .w-chat-input__card, html body .w-chat-input__intent-panel, html body .w-lesson-item, html body .w-sidebar-btn, html body .w-filter-badge, html body .w-chat-input__tabs,
            html body .w-chat-header__tools
                { background:${inner} !important; }
            html body .message-container.message-user { background:${bub(u)} !important; }
            html body .message-container.message-assistant { background:${bub(b)} !important; }
            html body .dropdown-menu, html body .modal-content, html body .ant-modal-content, html body .ant-dropdown-menu, html body .MuiPaper-root, html body .ant-card
                { background:${panel} !important; backdrop-filter:none !important; -webkit-backdrop-filter:none !important; }
            html body .w-header-new-btn, html body .w-send-btn:not([disabled]), html body .w-segment--active
                { background-color:${p} !important; }
            html body #lesson-sidebar .w-lesson-item--active { background-color:${actBg} !important; }`;
  }

  const afterCss = runHook('theme:pageCssAfter').filter(Boolean).join('\n');
  if (afterCss) css += '\n' + afterCss;

  // Publish once to legacy style element, then exclusively via adopted stylesheet.
  if (!RC.themeSheet) styleEl.textContent = css;
  if (!RC.themeSheet) {
    RC.themeSheet = new CSSStyleSheet();
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, RC.themeSheet];
  }
  RC.themeSheet.replaceSync(css);
  styleEl.media = 'not all';
}

return { applyTheme };
})();

// --- src/features/theme/theme-transfer.js ---
const __m24 = (() => {
// Portable theme JSON export/import validation and UI wiring.
const { cfg, DEFAULTS } = __m1;
const { toast } = __m2;
const { VID_KEY, VID_LOCAL, VID_MAX } = __m22;

const themeKeys = [
  'primary', 'userBubble', 'botBubble', 'chatBg', 'msgBg', 'panelBg', 'pageBg',
  'fontSize', 'fontFamily', 'bgImage', 'bgBlur', 'autoTheme', 'glass', 'glassBlur', 'glassAlpha', 'siteWide',
  'dashboardBg', 'imageThemeMode', 'consolePrimary', 'consoleSecondary', 'consoleWidth', 'consoleHeight',
];
const colors = [...themeKeys.slice(0, 7), 'dashboardBg', 'consolePrimary', 'consoleSecondary'];
const ranges = {
  fontSize: [12, 22],
  bgBlur: [0, 20],
  glassBlur: [0, 30],
  glassAlpha: [15, 90],
  consoleWidth: [320, 560],
  consoleHeight: [420, 820],
};
const dataMedia = /^data:(?:image\/(?:png|jpeg|gif|webp|avif)|video\/(?:mp4|webm));base64,[A-Za-z0-9+/]*={0,2}$/;

function validateTheme(doc) {
  if (!doc || doc.format !== 'ultimate-rc-theme' || doc.version !== 1 || !doc.theme || typeof doc.theme !== 'object' || Array.isArray(doc.theme)) {
    throw Error('File theme không đúng định dạng hoặc phiên bản.');
  }
  if (Object.keys(doc).some(k => !['format', 'version', 'theme', 'video'].includes(k))) {
    throw Error('File có trường không hợp lệ.');
  }
  const t = {
    dashboardBg: cfg.dashboardBg || DEFAULTS.dashboardBg,
    imageThemeMode: cfg.imageThemeMode || 'dark',
  };
  for (const key of ['consolePrimary', 'consoleSecondary', 'consoleWidth', 'consoleHeight']) {
    t[key] = cfg[key] ?? DEFAULTS[key];
  }
  for (const [k, v] of Object.entries(doc.theme)) {
    if (!themeKeys.includes(k)) throw Error('Thuộc tính không hợp lệ: ' + k);
    let ok;
    if (colors.includes(k)) ok = typeof v === 'string' && /^#[\da-f]{6}$/i.test(v);
    else if (ranges[k]) ok = Number.isFinite(v) && v >= ranges[k][0] && v <= ranges[k][1];
    else if (['autoTheme', 'glass', 'siteWide'].includes(k)) ok = typeof v === 'boolean';
    else if (k === 'imageThemeMode') ok = ['dark', 'light', 'auto'].includes(v);
    else if (k === 'fontFamily') ok = typeof v === 'string' && v.length <= 160 && /^[\p{L}\p{N}\s,"'-]*$/u.test(v);
    else if (k === 'bgImage') {
      ok = typeof v === 'string' && (v === '' || v === VID_LOCAL || dataMedia.test(v));
      if (!ok && typeof v === 'string') {
        try {
          const u = new URL(v);
          ok = ['https:', 'http:'].includes(u.protocol) && !/[\s'"\\<>]/.test(v);
        } catch {}
      }
    }
    if (!ok) throw Error('Giá trị không hợp lệ: ' + k);
    t[k] = v;
  }
  if (themeKeys.some(k => !Object.hasOwn(t, k))) throw Error('File thiếu thiết lập theme.');
  if (
    t.bgImage === VID_LOCAL &&
    (typeof doc.video !== 'string' ||
      !/^data:video\/(mp4|webm);base64,/.test(doc.video) ||
      !dataMedia.test(doc.video) ||
      doc.video.length > Math.ceil(VID_MAX / 3) * 4 + 100)
  ) {
    throw Error('Video thiếu, sai định dạng hoặc quá 14 MB.');
  }
  if (t.bgImage !== VID_LOCAL && doc.video !== undefined) throw Error('Video không khớp theme.');
  return t;
}

function mountThemeTransfer({$}) {
  $('#theme-export')?.addEventListener('click', async () => {
    try {
      await RC.flush();
      const doc = {
        format: 'ultimate-rc-theme',
        version: 1,
        theme: Object.fromEntries(themeKeys.map(k => [k, cfg[k]])),
      };
      if (cfg.bgImage === VID_LOCAL) doc.video = GM_getValue(VID_KEY, '');
      validateTheme(doc);
      const blob = new Blob([JSON.stringify(doc, null, 2)], {type: 'application/json'});
      if (blob.size > 25 * 1024 * 1024) throw Error('Theme quá 25 MB. Hãy dùng ảnh/video nhỏ hơn.');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Ultimate-RC-theme.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      toast('Đã xuất theme, kèm nền đã tải lên.');
    } catch (e) {
      toast(e.message);
    }
  });

  $('#theme-import')?.addEventListener('click', () => $('#theme-file').click());

  $('#theme-file')?.addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 25 * 1024 * 1024) throw Error('File theme tối đa 25 MB.');
      const doc = JSON.parse(await file.text());
      const theme = validateTheme(doc);
      await RC.themeImport({...cfg, ...theme, themeBasePalette: null, autoFor: theme.bgImage}, doc.video);
      location.reload();
    } catch (err) {
      toast('Không nhập được: ' + err.message);
    }
  });
}

return { validateTheme, mountThemeTransfer };
})();

// --- src/features/theme/index.js ---
const __m5 = (() => {
// Theme feature entrypoint: page theming, auto clock, console Giao diện tab,
// siteWide toggle, wallpaper upload, and portable theme transfer.
const { cfg, save } = __m1;
const { esc, toast, tgHtml } = __m2;
const { registerAction, registerHook } = __m14;
const { PRESETS, COLOR_KEYS } = __m20;
const { syncThemeMode, checkThemeClock, applyDashboardTheme } = __m21;
const { VID_KEY, VID_LOCAL, VID_MAX, bgCache, bgVid, bgSrc, ensureBgVideo, autoThemeFrom, setSyncInputs } = __m22;
const { applyTheme } = __m23;
const { mountThemeTransfer } = __m24;

const THEME_ICONS = [
  ['light', 'Sáng', 'sun', '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>'],
  ['dark', 'Tối', 'moon', '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>'],
  ['auto', 'Tự động theo giờ', 'sun-moon', '<path d="M12 2v2"/><path d="M14.837 16.385a6 6 0 1 1-7.223-7.222c.624-.147.97.66.715 1.248a4 4 0 0 0 5.26 5.259c.589-.255 1.396.09 1.248.715"/><path d="M16 12a4 4 0 0 0-4-4"/><path d="m19 5-1.256 1.256"/><path d="M20 12h2"/>'],
];

function initThemeRuntime() {
  registerAction('theme:apply', applyTheme);
  registerAction('theme:applyDashboard', applyDashboardTheme);
  registerAction('theme:getPresets', () => PRESETS);

  applyTheme();
  ensureBgVideo();
  setInterval(() => { try { ensureBgVideo(); } catch (e) {} }, 1500);
  setInterval(() => checkThemeClock(applyTheme), 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkThemeClock(applyTheme); });
  window.addEventListener('focus', () => checkThemeClock(applyTheme));

  registerHook('console:settingInput', ({key, target, $}) => {
    if (target.type === 'color') cfg.themeBasePalette = null;
    if (key === 'imageThemeMode') syncThemeMode(true);
    if (key === 'fontSize') $('#fsv').textContent = cfg.fontSize + 'px';
  });

  registerHook('console:settingChanged', ({key}) => {
    if (key === 'glass' && cfg.glass && !cfg.bgImage) {
      toast('⚠ Kiểu kính mờ cần có ảnh nền — hãy dán link hoặc tải ảnh lên');
    }
  });
}

function mountThemeUI(consoleCtx) {
  const {root, $, $$, appendSectionHtml} = consoleCtx;

  const paletteModeButtons = `<div class="fld"><span id="rk-palette-mode-label">Chế độ màu</span><div class="console-theme-modes" role="group" aria-labelledby="rk-palette-mode-label" aria-describedby="rk-theme-hours">${THEME_ICONS.map(([mode, label, icon, paths]) => `<button type="button" class="ui-btn ui-tooltip console-theme-mode" data-theme-mode="${mode}" aria-label="${label}" data-tip="${label}" aria-pressed="${cfg.imageThemeMode === mode}"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-${icon} preview-icon" aria-hidden="true" focusable="false">${paths}</svg></button>`).join('')}</div></div>
        <p id="rk-theme-hours" class="console-theme-help">Áp dụng cho mọi bộ màu và ảnh nền. Tự động: sáng 07:00–19:00, tối 19:00–07:00 (giờ máy).</p>`;

  const themeHtml = `
        <h4>Bộ màu nhanh</h4>
        ${paletteModeButtons}
        <div class="presets">${PRESETS.map((p, i) => `<button class="pre" data-pre="${i}"><span class="sw">${['primary', 'userBubble', 'botBubble', 'pageBg'].map(k => `<i data-theme-key="${k}" data-c="${p.c[k]}"></i>`).join('')}</span>${p.n}</button>`).join('')}</div>
        <div class="row2" style="margin-bottom:16px"><button class="sm fl" id="theme-export">Xuất theme</button><button class="sm fl" id="theme-import">Nhập theme</button></div>
        <input type="file" id="theme-file" accept="application/json,.json" hidden>
        <h4>Tuỳ chỉnh màu</h4>
        <div class="grid">${COLOR_KEYS.map(([k, l]) => `<label class="col"><input type="color" data-k="${k}" value="${cfg[k]}">${l}</label>`).join('')}</div>
        <h4>Chữ</h4>
        <div class="fld"><span>Cỡ chữ</span><span class="inl"><input type="range" data-k="fontSize" min="12" max="22" value="${cfg.fontSize}"><span class="val" id="fsv">${cfg.fontSize}px</span></span></div>
        <div class="fld"><span>Font</span><input type="text" data-k="fontFamily" value="${esc(cfg.fontFamily)}" placeholder="VD: Segoe UI"></div>
        <h4 class="mt">Ảnh / video nền</h4>
        <div class="fld"><span>Link</span><input type="text" data-k="bgImage" value="${/^(data:|rc-vid:)/.test(cfg.bgImage) ? '' : esc(cfg.bgImage)}" placeholder="${/^(data:|rc-vid:)/.test(cfg.bgImage) ? '(đã tải lên)' : 'https://… ảnh, GIF, WebP, MP4, WebM'}"></div>
        <div class="fld"><span>Làm mờ</span><input type="range" data-k="bgBlur" min="0" max="20" value="${cfg.bgBlur}"></div>
        <div class="row2"><button class="sm fl" id="up">Tải ảnh/video lên</button><button class="sm fl" id="clearbg">Xoá ảnh nền</button></div>
        <label class="tg" data-tg="autoTheme"><div><b>Tự phối màu theo ảnh nền</b><span>Đổi ảnh nền → theme tự đổi màu cho hợp</span></div><input type="checkbox" data-k="autoTheme" ${cfg.autoTheme ? 'checked' : ''}><i class="sl"></i></label>
        <label class="tg" data-tg="glass"><div><b>Kiểu kính mờ (nền trang chat)</b><span>Ảnh làm nền trang chat, khung chat thành kính mờ</span></div><input type="checkbox" data-k="glass" ${cfg.glass ? 'checked' : ''}><i class="sl"></i></label>
        <div class="fld"><span>Độ mờ kính</span><input type="range" data-k="glassBlur" min="0" max="30" value="${cfg.glassBlur}"></div>
        <div class="fld"><span>Độ đặc của kính</span><input type="range" data-k="glassAlpha" min="15" max="90" value="${cfg.glassAlpha}"></div>
        <button class="sm fl wide" id="rk-pal">Lấy màu từ ảnh nền ngay</button>
        <input type="file" id="file" accept="image/*,video/mp4,video/webm,.gif,.webp,.mp4,.webm" hidden>`;

  appendSectionHtml('theme', themeHtml);

  // Site-wide theme toggle sits at the end of the Utilities tab.
  appendSectionHtml('feat', `<h4 class="mt">Giao diện</h4>${tgHtml(['siteWide', 'Đổi màu cả trang web', 'Áp theme ra ngoài khung chat'], cfg)}`);

  root.querySelectorAll('i[data-c]').forEach(i => { i.style.background = i.dataset.c; });

  setSyncInputs(() => COLOR_KEYS.forEach(([k]) => {
    const i = $('input[data-k="' + k + '"]');
    if (i) i.value = cfg[k];
  }));

  $$('[data-theme-mode]').forEach(button => button.addEventListener('click', () => {
    if (cfg.imageThemeMode === button.dataset.themeMode) return;
    cfg.imageThemeMode = button.dataset.themeMode;
    syncThemeMode(true);
    save();
    applyTheme();
  }));

  const modeHint = document.createElement('div');
  modeHint.className = 'console-mode-hint';
  modeHint.setAttribute('popover', 'manual');
  root.querySelector('.w').appendChild(modeHint);
  let hintTimer;
  const hideModeHint = () => { clearTimeout(hintTimer); modeHint.hidePopover(); };
  const scheduleHide = () => { clearTimeout(hintTimer); hintTimer = setTimeout(hideModeHint, 120); };

  $$('[data-theme-mode]').forEach(button => {
    button.classList.remove('ui-tooltip');
    const show = () => {
      clearTimeout(hintTimer);
      modeHint.textContent = button.getAttribute('aria-label');
      modeHint.showPopover();
      const rect = button.getBoundingClientRect();
      const width = modeHint.getBoundingClientRect().width;
      const center = Math.max(width / 2 + 4, Math.min(innerWidth - width / 2 - 4, rect.left + rect.width / 2));
      modeHint.style.left = center + 'px';
      modeHint.style.top = (rect.top - 8) + 'px';
    };
    button.addEventListener('pointerenter', show);
    button.addEventListener('focus', show);
    button.addEventListener('pointerleave', () => { if (!button.matches(':focus-visible')) scheduleHide(); });
    button.addEventListener('blur', scheduleHide);
    button.addEventListener('click', hideModeHint);
  });
  modeHint.addEventListener('pointerenter', () => clearTimeout(hintTimer));
  modeHint.addEventListener('pointerleave', scheduleHide);
  root.addEventListener('keydown', event => { if (event.key === 'Escape') hideModeHint(); });
  root.addEventListener('scroll', hideModeHint, true);
  window.addEventListener('resize', hideModeHint);

  $$('.pre').forEach(b => b.addEventListener('click', () => {
    const p = PRESETS[+b.dataset.pre];
    cfg.themeBasePalette = {...p.c};
    cfg.autoTheme = false;
    const autoInput = $('input[data-k="autoTheme"]');
    if (autoInput) autoInput.checked = false;
    syncThemeMode(true);
    save();
    applyTheme();
    COLOR_KEYS.forEach(([k]) => {
      const i = $('input[data-k="' + k + '"]');
      if (i) i.value = cfg[k];
    });
    toast('🎨 Bộ màu: ' + p.n);
  }));

  $('#clearbg')?.addEventListener('click', () => {
    cfg.bgImage = '';
    try { GM_deleteValue(VID_KEY); } catch (e) {}
    save();
    applyTheme();
    const i = $('input[data-k="bgImage"]');
    if (i) {
      i.value = '';
      i.placeholder = 'https://… ảnh, GIF, WebP, MP4, WebM';
    }
  });

  $('#rk-pal')?.addEventListener('click', () => {
    const src = bgSrc(cfg.bgImage || '', applyTheme);
    if (!cfg.bgImage) toast('Chưa có ảnh nền — hãy dán link hoặc tải ảnh lên trước');
    else if (!src) toast('⏳ Đang tải ảnh nền, bấm lại sau vài giây');
    else autoThemeFrom(src, true, applyTheme);
  });

  $('#up')?.addEventListener('click', () => $('#file').click());
  $('#file')?.addEventListener('change', e => {
    const f = e.target.files[0];
    if (!f) return;
    const isVid = /^video\//i.test(f.type) || /\.(mp4|webm)$/i.test(f.name);
    if (isVid && f.size > VID_MAX) {
      toast('❌ Video quá nặng (' + Math.round(f.size / 1048576) + 'MB) — tải lên tối đa ' + Math.round(VID_MAX / 1048576) + 'MB, hoặc dùng link');
      e.target.value = '';
      return;
    }
    const rd = new FileReader();
    rd.onload = () => {
      if (isVid) {
        try { GM_setValue(VID_KEY, rd.result); } catch (err) { toast('❌ Không lưu được video: ' + ((err && err.message) || err)); return; }
        delete bgCache[VID_LOCAL];
        delete bgVid[VID_LOCAL];
        cfg.bgImage = VID_LOCAL;
        save();
        applyTheme();
        toast('🎬 Đã đặt video nền');
      } else {
        cfg.bgImage = rd.result;
        save();
        applyTheme();
        toast(f.type === 'image/gif' || f.type === 'image/webp' ? '🖼️ Đã đặt ảnh nền (ảnh động chạy được)' : '🖼️ Đã đặt ảnh nền');
      }
      e.target.value = '';
    };
    rd.readAsDataURL(f);
  });

  mountThemeTransfer(consoleCtx);
  applyDashboardTheme();
}

return { initThemeRuntime, mountThemeUI };
})();

// --- src/features/backup/page-trigger.js ---
const __m6 = (() => {
// Mounts the embedded extension-origin full-settings backup iframe inside the Console Utilities tab.
const { registerHook } = __m14;

function mountBackupUI({root, $, appendSectionHtml, panel, togglePanel}) {
  appendSectionHtml(
    'feat',
    '<h4 class="mt">Sao lưu cài đặt</h4><iframe id="rc-backup-frame" class="rc-backup-frame" title="Sao lưu cài đặt"></iframe>'
  );

  const frame = $('#rc-backup-frame');
  const wrapper = root.querySelector('.w');
  if (!frame || !wrapper) return;

  const backupUrl = typeof RC !== 'undefined' && typeof RC.backupFrameUrl === 'string' ? RC.backupFrameUrl : '';
  let backupOrigin = '';
  if (backupUrl) {
    try {
      backupOrigin = new URL(backupUrl).origin;
      frame.src = backupUrl;
    } catch {
      backupOrigin = '';
    }
  }

  const syncTheme = () => {
    if (!backupOrigin || !frame.contentWindow) return;
    const style = getComputedStyle(wrapper);
    const colors = Object.fromEntries(
      ['--bg', '--fg', '--surface', '--line', '--acc', '--secondary', '--mut'].map(name => [
        name,
        style.getPropertyValue(name).trim(),
      ])
    );
    frame.contentWindow.postMessage({rcSettingsBackup: 'theme', colors}, backupOrigin);
  };

  frame.addEventListener('load', syncTheme);
  new MutationObserver(syncTheme).observe(wrapper, {attributes: true, attributeFilter: ['style', 'class']});
  registerHook('console:settingChanged', syncTheme);

  window.addEventListener('message', event => {
    if (!backupOrigin || event.source !== frame.contentWindow || event.origin !== backupOrigin) return;
    const data = event.data;
    if (data?.rcSettingsBackup === 'resize' && Number.isFinite(data.height)) {
      const clamped = Math.max(40, Math.min(600, Math.ceil(data.height)));
      frame.style.height = clamped + 'px';
    } else if (data?.rcSettingsBackup === 'imported') {
      location.reload();
    } else if (data?.rcSettingsBackup === 'escape' && panel?.classList.contains('open')) {
      togglePanel(false);
    }
  });
}

return { mountBackupUI };
})();

// --- src/features/nav-icons/index.js ---
const __m7 = (() => {
// EduNext owns the original image nodes; retain them for React reconciliation
// while replacing left-navigation icons with crisp Lucide SVGs.

function initNavIcons() {
  const icons = {
    'Account avatar': ['user', '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'],
    'Home': ['house', '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'],
    'Assignments': ['file-text', '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>'],
    'Upcoming slots': ['calendar-clock', '<path d="M16 14v2.2l1.6 1"/><path d="M16 2v3"/><path d="M21 7.338V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2h2.338"/><path d="M3 9h5.859"/><path d="M8 2v3"/><circle cx="16" cy="16" r="6"/>'],
    'User guide': ['book-open-text', '<path d="M12 5v16"/><path d="M16 13h2"/><path d="M16 9h2"/><path d="M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z"/><path d="M6 13h2"/><path d="M6 9h2"/>'],
    'Contact Support': ['headset', '<path d="M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Zm0 0a9 9 0 1 1 18 0m0 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z"/><path d="M21 16v2a4 4 0 0 1-4 4h-5"/>'],
    'Frequently Asked Questions': ['circle-question-mark', '<circle cx="12" cy="12" r="10"/><path d="M9 9.5a3 2.5 0 016 0c0 2-2 2-3 3.5"/><path d="M12 17h.01"/>'],
  };
  const aliases = {Account: 'Account avatar', Support: 'Contact Support', FAQ: 'Frequently Asked Questions'};
  const owned = new WeakMap();
  const offsets = new WeakMap();
  const observed = new WeakSet();

  function centerIcons() {
    document.querySelectorAll('.left-navigation').forEach(nav => {
      const bounds = nav.getBoundingClientRect();
      if (!bounds.width) return;
      const center = bounds.left + bounds.width / 2;
      nav.querySelectorAll('.rc-nav-svg').forEach(svg => {
        const rect = svg.getBoundingClientRect();
        if (!rect.width) return;
        const offset = (offsets.get(svg) || 0) + center - rect.left - rect.width / 2;
        offsets.set(svg, offset);
        const verticalOffset = svg.classList.contains('lucide-user') ? 8 : 0;
        svg.style.setProperty('translate', `${offset}px ${verticalOffset}px`, 'important');
      });
    });
  }

  const layoutObserver = new ResizeObserver(centerIcons);
  const accountSheet = new CSSStyleSheet();
  accountSheet.replaceSync(`
    .left-navigation .ps-menu-button:has(.ps-menu-icon .rc-nav-svg) > .ps-menu-label {
      display:none !important;
    }
    .left-navigation .ps-menu-button:has(.rc-nav-svg) {
      padding-inline:0 !important; justify-content:center !important;
      align-items:center !important;
    }
    .left-navigation .ps-menu-icon:has(.rc-nav-svg) {
      margin-inline:0 !important; display:flex !important;
      justify-content:center !important; align-items:center !important;
      flex-shrink:0 !important;
    }
    .left-navigation .ps-menu-label:has(img:is([alt="Account avatar"], [alt="Account"])) {
      flex:1 1 auto !important; width:100% !important; text-align:center !important;
    }
    .left-navigation [role="button"]:has(> img:is([alt="Account avatar"], [alt="Account"])) {
      width:100% !important; text-align:center !important;
      display:flex !important; flex-direction:column !important; align-items:center !important;
    }
    .left-navigation .rc-nav-svg.lucide-user {
      display:block !important; box-sizing:content-box !important;
      width:24px !important; height:24px !important; padding:4px !important;
      margin:0 !important; vertical-align:middle !important;
    }
  `);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, accountSheet];

  function scan() {
    document.querySelectorAll('.left-navigation, .left-navigation .ps-menu-button').forEach(el => {
      if (!observed.has(el)) { observed.add(el); layoutObserver.observe(el); }
    });
    document.querySelectorAll('.left-navigation img[alt]').forEach(img => {
      const label = img.getAttribute('alt');
      const key = aliases[label] || label;
      const icon = Object.hasOwn(icons, key) && icons[key];
      const previous = owned.get(img);
      if (!icon) {
        if (previous) { previous.svg.remove(); img.style.display = previous.display; owned.delete(img); }
        return;
      }
      if (previous?.key === key && img.nextElementSibling === previous.svg) return;
      previous?.svg.remove();
      const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-${icon[0]} preview-icon rc-nav-svg">${icon[1]}</svg>`;
      const svg = document.importNode(new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement, true);
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', label);
      svg.setAttribute('focusable', 'false');
      svg.style.cssText = 'width:24px;height:24px;flex-shrink:0;vertical-align:middle;pointer-events:none';
      owned.set(img, {key, svg, display: previous?.display ?? img.style.display});
      img.after(svg);
      img.style.display = 'none';
    });
    centerIcons();
  }

  function start() {
    scan();
    let pending = false;
    new MutationObserver(() => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => { pending = false; scan(); });
    }).observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['alt', 'class']});
    window.addEventListener('resize', centerIcons);
    document.fonts?.ready.then(centerIcons);
  }

  document.body ? start() : document.addEventListener('DOMContentLoaded', start, {once: true});
}

return { initNavIcons };
})();

// --- src/features/source-first/fiber-reader.js ---
const __m26 = (() => {
// Exact React fiber message matching for original text recovery.
// Only reads the exact assistant message owning this canvas, never beforeContent or hints.

const CONT_SEL = '.chat-messages [data-testid="chat-canvas-container"]';

function containers() {
  return [...document.querySelectorAll(CONT_SEL)];
}

function urlOfContainer(cont) {
  try {
    const k = Object.keys(cont).find(x => x.startsWith('__reactFiber$'));
    let f = k && cont[k];
    for (let i = 0; f && i < 40; i++, f = f.return) {
      const c = f.memoizedProps && f.memoizedProps.canvas;
      if (!c) continue;
      const first = Array.isArray(c) ? c[0] : c;
      if (first && first.url) return first.url;
    }
  } catch (e) {}
  return null;
}

function texCandidates(cont) {
  try {
    const key = Object.keys(cont).find(k => k.startsWith('__reactFiber$'));
    let f = key && cont[key];
    let canvas = null;
    for (let lvl = 0; f && lvl < 20; lvl++, f = f.return) {
      const props = f.memoizedProps;
      if (!canvas && props?.canvas) {
        const cs = Array.isArray(props.canvas) ? props.canvas : [props.canvas];
        if (cs.length !== 1) return [];
        canvas = cs[0];
      }
      if (!canvas || !Array.isArray(props?.messages)) continue;
      if (props.messages.length > 2000) return [];
      const matches = props.messages.filter(m => {
        const c = m?.metadata?.canvas;
        return m?.role === 'assistant' && c && !Array.isArray(c) &&
          (c === canvas || (canvas.object_key && c.object_key === canvas.object_key));
      });
      if (matches.length !== 1) return [];
      const text = matches[0].content;
      return typeof text === 'string' && text.trim() && text.length <= 200000
        ? [{path: 'L' + lvl + '.messages[matched].content', lvl, text}] : [];
    }
  } catch (_) {}
  return [];
}

function latexSourceOf(cont) {
  return texCandidates(cont)[0]?.text.trim() || null;
}

function originalResult(url, {sourceFirst, getContainers = containers, getUrlOf = urlOfContainer} = {}) {
  if (!sourceFirst) return null;
  const matches = getContainers().filter(c => getUrlOf(c) === url);
  if (matches.length !== 1) return null;
  const text = latexSourceOf(matches[0]);
  return text ? {text, segments: [{type: 'text', text}], original: true} : null;
}

return { CONT_SEL, containers, urlOfContainer, texCandidates, latexSourceOf, originalResult };
})();

// --- src/features/source-first/index.js ---
const __m8 = (() => {
// Source-first feature: recovers exact original assistant text from React fibers
// before falling back to local OCR. Mutually exclusive with explicit auto-OCR (`wip`).
const { cfg } = __m1;
const { log, toast, tgHtml } = __m2;
const { registerAction, registerHook, runAction } = __m14;
const { containers, urlOfContainer, texCandidates, latexSourceOf, originalResult } = __m26;

function initSourceFirstRuntime() {
  registerAction('sourceFirst:resolveUrl', url => originalResult(url, {sourceFirst: cfg.sourceFirst}));
  registerAction('sourceFirst:latexOfContainer', cont => (cfg.sourceFirst ? latexSourceOf(cont) : null));
  registerAction('sourceFirst:recoverAll', ({segByUrl, applyToContainer}) => {
    if (!cfg.sourceFirst || !cfg.replaceBubble) return;
    for (const cont of containers()) {
      const text = latexSourceOf(cont);
      if (!text) continue;
      const box = cont.parentElement?.querySelector(':scope > .rc-ocr-text');
      if (box?.dataset.src === 'latex' && box.dataset.text === text) continue;
      const segs = segByUrl.get(urlOfContainer(cont)) || [];
      applyToContainer(cont, text, [{type: 'text', text}, ...segs.filter(g => g.type === 'img' && !g.preserved)]);
    }
  });
  registerAction('sourceFirst:probeLatex', () => {
    const conts = containers();
    if (!conts.length) { toast('Chưa có tin nhắn ảnh nào để dò'); return; }
    let hit = 0;
    conts.forEach((c, i) => {
      const cands = texCandidates(c);
      if (cands.length) hit++;
      log('Dò LaTeX bong bóng #' + i, cands.length ? cands.slice(0, 5).map(x => x.path + ' → ' + x.text.slice(0, 160)) : '(không thấy chuỗi LaTeX trong props)');
    });
    toast(hit ? '🔬 Thấy nguồn LaTeX ở ' + hit + '/' + conts.length + ' bong bóng (xem Console [RC])' : '🔬 Trang không giữ nguồn LaTeX trong props — vẫn dùng OCR chữ');
  });

  registerHook('console:settingInput', ({key}) => {
    if (key === 'sourceFirst' && cfg.sourceFirst) cfg.wip = false;
    if (key === 'wip' && cfg.wip) cfg.sourceFirst = false;
  });

  registerHook('console:settingChanged', ({key}) => {
    if (key === 'sourceFirst' && cfg.sourceFirst) {
      runAction('ocr:reapplyAll');
      runAction('ocr:forceScan');
    }
  });
}

function mountSourceFirstUI({prependSectionAfterIntro}) {
  prependSectionAfterIntro(
    'ocr',
    tgHtml(['sourceFirst', 'Ưu tiên văn bản gốc', 'Dùng chữ gốc khi có; tự dùng OCR dự phòng nếu thiếu'], cfg)
  );
}

return { initSourceFirstRuntime, mountSourceFirstUI };
})();

// --- src/features/ocr/page/ocr-bubble-styles.js ---
const __m27 = (() => {
// Page-level CSS for OCR text boxes, question boxes, selectable tables, and SVG toolbar.
const OCR_BUBBLE_CSS = `
            [data-rc-hidden="1"] { display:none !important; }
            .rc-ocr-text { width:100%; box-sizing:border-box; }
            .rc-ocr-body { white-space:pre-wrap; word-break:break-word; line-height:1.65; padding:12px 16px; }
            .rc-seg-text { white-space:pre-wrap; word-break:break-word; }
            .rc-qbox { background:#fff !important; color:#1f2937 !important; border:1px solid #d5d8dd; border-radius:16px; padding:16px 20px 17px; margin:14px 0 12px; box-shadow:0 1px 3px rgba(15,23,42,.07); }
            .rc-qlab { font-size:.8em; color:#6b7280 !important; margin-bottom:12px; line-height:1.2; }
            .rc-qbody { white-space:pre-wrap; word-break:break-word; font-weight:500; line-height:1.55; }
            .rc-ocr-table-wrap { max-width:100%; overflow:auto; margin:10px 0; white-space:normal; background:#fff !important; color:#1f2937 !important; }
            .rc-ocr-table-wrap:focus-visible { outline:2px solid currentColor; outline-offset:2px; }
            html body .rc-ocr-table { width:100%; table-layout:fixed; border-collapse:collapse; border-spacing:0; color:#1f2937 !important; background:#fff !important; font-family:inherit; font-size:1rem; line-height:1.5; }
            html body .rc-ocr-table :is(thead,tbody,tr) { background:#fff !important; color:#1f2937 !important; }
            html body .rc-ocr-table th, html body .rc-ocr-table td { border:1px solid #9ca3af !important; padding:9px 10px; text-align:start; vertical-align:top; white-space:pre-wrap; overflow-wrap:anywhere; background:#fff !important; color:#1f2937 !important; font-weight:400; box-shadow:none !important; }
            html body .rc-ocr-table th { font-weight:700; background:#e5e7eb !important; }
            .rc-ocr-fig { display:block; max-width:100%; height:auto; margin:8px 0; border-radius:8px; background:#fff; }
            .rc-ocr-bar { display:flex; align-items:center; justify-content:flex-start; flex-wrap:wrap; gap:6px; margin:8px 12px 0; padding:6px 0 8px; border-top:1px solid color-mix(in srgb,currentColor 12%,transparent); }
            .rc-ocr-bar button { display:inline-flex !important; align-items:center; gap:8px; border:0 !important; background:transparent !important; color:inherit !important; box-shadow:none !important; border-radius:10px; padding:10px 16px; font:500 14px/1.4 system-ui !important; cursor:pointer; opacity:.75; transition:background .15s,opacity .15s; }
            .rc-ocr-bar button svg { flex:none; stroke:currentColor !important; fill:none !important; }
            .rc-ocr-bar button:hover { opacity:1; background:color-mix(in srgb,currentColor 14%,transparent) !important; }
            .rc-ocr-bar button:focus-visible { outline:2px solid currentColor; outline-offset:2px; }
            .rc-fidelity-note { flex-basis:100%; font-size:11px; opacity:.7; }`;

return { OCR_BUBBLE_CSS };
})();

// --- src/features/ocr/page/question-box.js ---
const __m30 = (() => {
// Splits recognized or recovered text into plain segments and "Câu hỏi" / "Question" boxes.
const { cfg } = __m1;

function splitQuestionBoxes(text) {
  const lines = String(text).split('\n');
  const out = [];
  let cur = [];
  let i = 0;
  const flushText = () => {
    const t = cur.join('\n').replace(/^\n+|\n+$/g, '');
    if (t.trim()) out.push({q: false, t});
    cur = [];
  };
  const folded = l => l.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd');
  const heading = l => /^\s*(C[aâ]u\s+h[oỏ]i|Questiong?)\s*(?::\s*(.*)|$)/i.exec(l);
  const isEnd = l =>
    /^\s*(Ban|Em|Cac ban|Hay)\b.*(tra loi|viet|dien|nhap).*(dinh dang|mau|nhu sau|sau day|sau nhe|sau:)/i.test(folded(l)) ||
    /^\s*(Tra loi|Answer)\s*:/i.test(folded(l)) ||
    /^\s*(?:Please\s+)?(?:answer|respond|reply)\b.*\b(?:format|pattern|template|following)\b/i.test(l);

  while (i < lines.length) {
    const m = heading(lines[i]);
    if (!m) { cur.push(lines[i++]); continue; }
    flushText();
    const label = /^question/i.test(m[1]) ? 'Question' : 'Câu hỏi';
    const body = m[2] ? [m[2]] : [];
    i++;
    while (i < lines.length && !isEnd(lines[i]) && !heading(lines[i])) body.push(lines[i++]);
    const bt = body
      .join('\n')
      .replace(/^\s*\n+|\n+\s*$/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/([^.?!:;\n])\n(?=[a-zà-ỹ])/g, '$1 ');
    if (bt.trim()) out.push({q: true, t: bt, label});
    else cur.push(lines[i - 1]);
  }
  flushText();
  return out;
}

function renderTextSeg(body, t, useQBox = cfg.qBox !== false) {
  const parts = useQBox ? splitQuestionBoxes(t) : [{q: false, t}];
  (parts.length ? parts : [{q: false, t}]).forEach(pt => {
    const d = document.createElement('div');
    if (pt.q) {
      d.className = 'rc-qbox';
      const l = document.createElement('div');
      l.className = 'rc-qlab';
      l.textContent = pt.label || 'Câu hỏi';
      const b = document.createElement('div');
      b.className = 'rc-qbody';
      b.textContent = pt.t;
      d.append(l, b);
    } else {
      d.className = 'rc-seg-text';
      d.textContent = pt.t;
    }
    body.appendChild(d);
  });
}

return { splitQuestionBoxes, renderTextSeg };
})();

// --- src/features/ocr/page/ocr-bubble.js ---
const __m29 = (() => {
// Renders selectable OCR text, tables, inline colored glyphs, diagrams, and toolbar
// inside an EduNext assistant message bubble without removing React's canvas container.
const { runAction } = __m14;
const { renderTextSeg } = __m30;

const icon = path => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const COPY = icon('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>');
const PICTURE = icon('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 6-6 4 4 3-3 5 5"/>');
const TEXT = icon('<path d="M5 5h14M12 5v14M8 19h8"/>');
const CHECK = icon('<path d="m5 12 4 4L19 6"/>');

function renderOcrTable(body, segment) {
  const wrapper = document.createElement('div');
  wrapper.className = 'rc-ocr-table-wrap';
  wrapper.tabIndex = 0;
  wrapper.setAttribute('role', 'region');
  wrapper.setAttribute('aria-label', 'Bảng được nhận dạng từ ảnh');
  const table = document.createElement('table');
  table.className = 'rc-ocr-table';
  const tbody = document.createElement('tbody');
  segment.rows.forEach((row, index) => {
    const tr = document.createElement('tr');
    const heading = index === 0 && segment.header;
    row.forEach(value => {
      const cell = document.createElement(heading ? 'th' : 'td');
      if (heading) cell.scope = 'col';
      cell.textContent = value;
      tr.appendChild(cell);
    });
    if (heading) {
      const head = document.createElement('thead');
      head.appendChild(tr);
      table.appendChild(head);
    } else {
      tbody.appendChild(tr);
    }
  });
  table.appendChild(tbody);
  wrapper.appendChild(table);
  body.appendChild(wrapper);
}

function applyToContainer(cont, text, segs) {
  const host = cont.parentElement;
  if (!host) return;
  const tex = runAction('sourceFirst:latexOfContainer', cont);
  if (tex) {
    segs = [{type: 'text', text: tex}].concat((segs || []).filter(g => g.type === 'img' && !g.preserved));
    text = tex;
  }
  let box = host.querySelector(':scope > .rc-ocr-text');
  if (!box) {
    box = document.createElement('div');
    box.className = 'rc-ocr-text';
    box.innerHTML =
      '<div class="rc-ocr-body"></div><div class="rc-ocr-bar">' +
      `<button type="button" data-a="copy" title="Sao chép nội dung">${COPY}<span>Sao chép</span></button>` +
      `<button type="button" data-a="img" aria-pressed="false">${PICTURE}<span>Ảnh gốc</span></button></div>`;
    box.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('button[data-a]');
      if (!b) return;
      e.stopPropagation();
      const body = box.querySelector('.rc-ocr-body');
      if (b.dataset.a === 'copy') {
        GM_setClipboard(box.dataset.text || body.textContent, 'text');
        clearTimeout(b._rcTimer);
        b.innerHTML = CHECK + '<span>Đã chép</span>';
        b._rcTimer = setTimeout(() => { b.innerHTML = COPY + '<span>Sao chép</span>'; }, 1500);
        return;
      }
      const c = host.querySelector(':scope > [data-testid="chat-canvas-container"]');
      const wantImg = box.dataset.showImg !== '1';
      box.dataset.showImg = wantImg ? '1' : '0';
      if (c) c.setAttribute('data-rc-hidden', wantImg ? '0' : '1');
      body.style.display = wantImg ? 'none' : '';
      b.innerHTML = wantImg ? (TEXT + '<span>Bản chữ</span>') : (PICTURE + '<span>Ảnh gốc</span>');
      b.setAttribute('aria-pressed', String(wantImg));
    });
    cont.after(box);
  }
  const body = box.querySelector('.rc-ocr-body');
  body.textContent = '';
  if (segs && segs.length) {
    segs.forEach(g => {
      if (g.type === 'table') { renderOcrTable(body, g); return; }
      if (g.type === 'rich') {
        const line = document.createElement('div');
        line.className = 'rc-seg-text';
        for (let i = 0; i < g.parts.length; i++) {
          const part = g.parts[i], prev = g.parts[i - 1], next = g.parts[i + 1];
          if (part.type === 'text') {
            if (prev?.type === 'icon') line.appendChild(document.createTextNode(' '));
            line.appendChild(document.createTextNode(part.text));
            if (next?.type === 'icon') line.appendChild(document.createTextNode(' '));
          } else {
            const iconEl = document.createElement('img');
            iconEl.src = part.src;
            iconEl.width = part.w;
            iconEl.height = part.h;
            iconEl.alt = '[emoji/ký hiệu trong ảnh]';
            iconEl.title = 'Giữ ảnh gốc; chưa nhận dạng thành Unicode';
            iconEl.style.cssText = 'display:inline-block;vertical-align:middle;max-width:100%';
            line.appendChild(iconEl);
          }
        }
        body.appendChild(line);
      } else if (g.type === 'img') {
        const im = document.createElement('img');
        im.className = 'rc-ocr-fig';
        im.src = g.src;
        im.width = g.w;
        if (g.preserved) {
          im.title = g.copyText;
          im.style.cssText = 'display:block;max-width:100%;height:auto;border-radius:4px';
        }
        im.alt = 'Hình trong câu trả lời';
        body.appendChild(im);
      } else {
        renderTextSeg(body, g.text);
      }
    });
  } else {
    renderTextSeg(body, text);
  }
  box.dataset.text = text;
  box.dataset.src = tex ? 'latex' : 'ocr';
  const bar = box.querySelector('.rc-ocr-bar');
  bar.querySelector('.rc-fidelity-note')?.remove();
  if (!tex && segs?.some(g => g.preserved)) {
    const note = document.createElement('small');
    note.className = 'rc-fidelity-note';
    note.textContent = 'Ký hiệu chưa đọc chắc: giữ ảnh; Copy có đánh dấu.';
    bar.appendChild(note);
  }
  if (box.dataset.showImg !== '1') cont.setAttribute('data-rc-hidden', '1');
}

return { renderOcrTable, applyToContainer };
})();

// --- src/features/ocr/page/ocr-queue.js ---
const __m28 = (() => {
// Page-side OCR job queue, image observation (PerformanceObserver + drawImage hook),
// offscreen OCR dispatch, and bubble replacement lifecycle.
const { cfg } = __m1;
const { log, toast, whenBody } = __m2;
const { runAction } = __m14;
const { applyToContainer } = __m29;

const RES_RE = /chat-canvas|chats-artifacts/i;
const PART_RE = /chat-assistant(?:%3A|:)([^%/:]+)(?:%3A|:)part-(\d+)/i;
const groupId = u => { const m = PART_RE.exec(u); return m ? m[1] : u; };
const partNo = u => { const m = PART_RE.exec(u); return m ? +m[2] : 0; };

const CONT_SEL = '.chat-messages [data-testid="chat-canvas-container"]';
const getContainers = () => [...document.querySelectorAll(CONT_SEL)];

function urlOfContainerLocal(cont) {
  try {
    const k = Object.keys(cont).find(x => x.startsWith('__reactFiber$'));
    let f = k && cont[k];
    for (let i = 0; f && i < 40; i++, f = f.return) {
      const c = f.memoizedProps && f.memoizedProps.canvas;
      if (!c) continue;
      const first = Array.isArray(c) ? c[0] : c;
      if (first && first.url) return first.url;
    }
  } catch (e) {}
  return null;
}

function createOcrQueue(deps = {}) {
  const getCfg = deps.getCfg || (() => cfg);
  const containers = deps.containers || getContainers;
  const urlOfContainer = deps.urlOfContainer || urlOfContainerLocal;
  const resolveOriginal = deps.resolveOriginal || (u => runAction('sourceFirst:resolveUrl', u));
  const recoverOriginals = deps.recoverOriginals || (() => runAction('sourceFirst:recoverAll', {segByUrl, applyToContainer}));
  const applyBubble = deps.applyToContainer || applyToContainer;
  const sendClipboard = deps.setClipboard || ((t, type) => GM_setClipboard(t, type));
  const showToast = deps.toast || toast;
  const writeLog = deps.log || log;
  const getPerfEntries = deps.getPerfEntries || (() => {
    try { return performance.getEntriesByType('resource').map(e => e.name); } catch (e) { return []; }
  });

  const langsString = () => {
    const c = getCfg();
    return [c.ocrVie !== false && 'vie', c.ocrEng !== false && 'eng'].filter(Boolean).join('+') || 'vie';
  };
  const ocrUrl = deps.ocrUrl || (url => {
    const c = getCfg();
    return RC.ocr({url, langs: langsString(), threads: +c.ocrThreads || 0, idle: +c.hubIdle, keepWarm: !!c.ocrHub});
  });

  const urlState = new Map();
  const textByUrl = new Map();
  const segByUrl = new Map();
  const shown = new Map();
  const queue = [];
  const grpPending = new Map();
  const grpFailed = new Set();
  let lastUrls = [];
  let lastPreview = '(chưa có)';
  let pending = [];
  let pendT = 0;

  function partsFor(id) {
    const m = new Map();
    [...textByUrl.keys()].filter(u => groupId(u) === id).forEach(u => m.set(partNo(u), u));
    return [...m.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]);
  }

  function combinedFor(id) {
    return partsFor(id).map(u => textByUrl.get(u)).filter(Boolean).join('\n\n').trim();
  }

  function segmentsFor(id) {
    const out = [];
    partsFor(id).forEach(u => (segByUrl.get(u) || []).forEach(g => out.push(g)));
    return out;
  }

  function showInBubble(id, text) {
    const segs = segmentsFor(id);
    if (!getCfg().replaceBubble || !text) return;
    const conts = containers();
    if (!conts.length) return;
    const idx = conts.findIndex(c => { const u = urlOfContainer(c); return u && groupId(u) === id; });
    if (idx < 0) return;
    shown.set(id, {text, segs, idx, total: conts.length});
    if (shown.size > 6) shown.delete(shown.keys().next().value);
    applyBubble(conts[idx], text, segs);
  }

  function reapplyAll() {
    recoverOriginals();
    if (!getCfg().replaceBubble) return;
    const conts = containers();
    shown.forEach((r, id) => {
      if (conts.length !== r.total || !conts[r.idx]) return;
      if (groupId(urlOfContainer(conts[r.idx]) || '') !== id) return;
      const host = conts[r.idx].parentElement;
      if (host && !host.querySelector(':scope > .rc-ocr-text')) applyBubble(conts[r.idx], r.text, r.segs);
    });
  }

  function restoreBubbles() {
    document.querySelectorAll('.rc-ocr-text').forEach(b => b.remove());
    document.querySelectorAll('[data-rc-hidden]').forEach(c => c.removeAttribute('data-rc-hidden'));
  }

  function finalizeGroup(g) {
    const full = combinedFor(g);
    if (full) {
      if (getCfg().autoCopy) sendClipboard(full, 'text');
      lastPreview = full.slice(0, 120);
      showToast(getCfg().autoCopy ? '✅ Đã quét + copy ' + full.length + ' ký tự' : '✅ Đã quét ' + full.length + ' ký tự');
      writeLog('✅ Văn bản sẵn sàng (' + full.length + ' ký tự):\n' + full);
    } else if (!grpFailed.has(g)) {
      showToast('Không đọc được chữ trong ảnh');
    }
    grpFailed.delete(g);
  }

  async function runJob(u) {
    const g = groupId(u);
    const t0 = Date.now();
    try {
      showToast(getCfg().sourceFirst ? 'Đang lấy văn bản · OCR dự phòng khi cần' : 'Đang quét ' + queue.length + ' ảnh...');
      const res = resolveOriginal(u) || await ocrUrl(u);
      if (res.original) writeLog('Văn bản gốc: bỏ qua OCR');
      const t = (res && res.text) || '';
      if (!t.trim()) throw new Error('Không đọc được chữ trong ảnh. Hãy thử quét lại.');
      textByUrl.set(u, t);
      segByUrl.set(u, (res && res.segments) || (t ? [{type: 'text', text: t}] : []));
      urlState.set(u, 'done');
      const ms = (res && res.ms) || {};
      writeLog('⏱ part-' + partNo(u) + ': ' + (Date.now() - t0) + 'ms tổng' + (ms.total ? ' (hub: tải ' + ms.load + ' · khởi tạo ' + ms.pool + ' · OCR ' + ms.ocr + ' · xử lý ' + ms.post + ' · ' + ms.workers + ' luồng · ' + (ms.strips || 1) + ' dải' + (ms.stripMs && ms.stripMs.length ? ' [' + ms.stripMs.join('/') + 'ms]' : '') + (ms.t ? ' · xử lý: đọc px ' + ms.t.lay + ', bảng ' + ms.t.bang + ', vùng ' + ms.t.vung + ', hình ' + ms.t.hinh + ' (' + ms.t.hinhs + ' hình)' : '') + ')' : ' (tab đơn: OCR ' + (ms.ocr || '?') + 'ms)'));
      const full = combinedFor(g);
      if (full) showInBubble(g, full);
    } catch (e) {
      urlState.set(u, 'fail');
      grpFailed.add(g);
      showToast('❌ ' + (e.message || e));
      writeLog('❌ Lỗi OCR:', e);
    } finally {
      const i = queue.indexOf(u);
      if (i >= 0) queue.splice(i, 1);
      const set = grpPending.get(g);
      if (set) {
        set.delete(u);
        if (!set.size) { grpPending.delete(g); finalizeGroup(g); }
      }
    }
  }

  function enqueue(url) {
    const s = urlState.get(url);
    if (s === 'queued' || s === 'done') return;
    if ([...textByUrl.keys()].some(k => groupId(k) === groupId(url) && partNo(k) === partNo(url))) {
      urlState.set(url, 'done');
      return;
    }
    urlState.set(url, 'queued');
    queue.push(url);
    const g = groupId(url);
    if (!grpPending.has(g)) grpPending.set(g, new Set());
    grpPending.get(g).add(url);
    runJob(url);
  }

  function noteUrl(url) {
    if (!url || !RES_RE.test(url)) return;
    if (!lastUrls.includes(url)) {
      lastUrls.push(url);
      if (lastUrls.length > 30) lastUrls.shift();
    }
    const c = getCfg();
    if (!c.wip && !c.sourceFirst) return;
    pending.push(url);
    clearTimeout(pendT);
    pendT = setTimeout(() => {
      const list = pending;
      pending = [];
      const cur = getCfg();
      if (!cur.wip && !cur.sourceFirst) return;
      const id = groupId(list[list.length - 1]);
      list.filter(x => groupId(x) === id).forEach(enqueue);
    }, 1500);
  }

  function allChatUrls() {
    const seen = new Set(), out = [];
    [...getPerfEntries(), ...lastUrls].forEach(u => {
      if (RES_RE.test(u) && !seen.has(u)) { seen.add(u); out.push(u); }
    });
    return out;
  }

  function forceScan() {
    const history = allChatUrls();
    const current = containers().map(urlOfContainer).filter(u => typeof u === 'string' && RES_RE.test(u));
    const urls = current.length ? current : history;
    if (!urls.length) { showToast('Chưa thấy ảnh câu trả lời nào'); return; }
    const id = groupId(urls[urls.length - 1]);
    const byPart = new Map();
    [...history, ...current].filter(u => groupId(u) === id).forEach(u => byPart.set(partNo(u), u));
    const mine = [...byPart.values()];
    mine.forEach(u => {
      const original = resolveOriginal(u);
      if (!original) return;
      const figures = (segByUrl.get(u) || []).filter(g => g.type === 'img' && !g.preserved);
      textByUrl.set(u, original.text);
      segByUrl.set(u, [...original.segments, ...figures]);
    });
    const cached = combinedFor(id);
    if (cached && mine.every(u => [...textByUrl.keys()].some(k => groupId(k) === id && partNo(k) === partNo(u)))) {
      sendClipboard(cached, 'text');
      showInBubble(id, cached);
      showToast('✅ Đã copy lại ' + cached.length + ' ký tự');
      return;
    }
    mine.forEach(u => { if (urlState.get(u) === 'fail') urlState.delete(u); enqueue(u); });
  }

  function startObservers() {
    let moT = 0;
    whenBody(() => {
      new MutationObserver(() => { clearTimeout(moT); moT = setTimeout(reapplyAll, 250); })
        .observe(document.body, {childList: true, subtree: true});
      setTimeout(reapplyAll, 0);
    });

    try {
      try { performance.setResourceTimingBufferSize(1000); } catch (e) {}
      new PerformanceObserver(list => list.getEntries().forEach(e => noteUrl(e.name)))
        .observe({type: 'resource', buffered: true});
    } catch (e) {
      writeLog('PerformanceObserver lỗi:', e);
    }

    try {
      const P = unsafeWindow.CanvasRenderingContext2D.prototype;
      const od = RC.originalDrawImage;
      P.drawImage = function (s, ...a) {
        RC.recordCanvasImage(this.canvas, s);
        try { if (s && s.tagName === 'IMG') noteUrl(s.currentSrc || s.src); } catch (e) {}
        return od.call(this, s, ...a);
      };
    } catch (e) {
      writeLog('Hook drawImage lỗi:', e);
    }

    RC.earlyUrls.splice(0).forEach(noteUrl);
  }

  return {
    queue,
    urlState,
    textByUrl,
    segByUrl,
    getLastPreview: () => lastPreview,
    partsFor,
    combinedFor,
    segmentsFor,
    showInBubble,
    reapplyAll,
    restoreBubbles,
    enqueue,
    runJob,
    noteUrl,
    allChatUrls,
    forceScan,
    startObservers,
  };
}

return { RES_RE, PART_RE, groupId, partNo, createOcrQueue };
})();

// --- src/features/ocr/page/index.js ---
const __m9 = (() => {
// OCR page feature entrypoint: bubble styles, queue/observers, Văn bản tab settings,
// OCR Reset button, and bottom-left #pill status/scan button.
const { cfg, save } = __m1;
const { log, toast, tgHtml } = __m2;
const { registerAction, registerHook, runAction } = __m14;
const { OCR_BUBBLE_CSS } = __m27;
const { createOcrQueue } = __m28;

let ocrQueue = null;
let renderStatusFn = () => {};

const hubAlive = () => !!GM_getValue('rc_ocr_status', {}).workers;
const closeHub = () => RC.ocrStop().catch(e => toast(e.message));

function initOcrRuntime() {
  registerHook('theme:pageCss', () => OCR_BUBBLE_CSS);

  ocrQueue = createOcrQueue();
  ocrQueue.startObservers();

  registerAction('ocr:forceScan', () => ocrQueue.forceScan());
  registerAction('ocr:reapplyAll', () => ocrQueue.reapplyAll());
  registerAction('ocr:restoreBubbles', () => ocrQueue.restoreBubbles());
  registerAction('ocr:renderStatus', () => { try { renderStatusFn(); } catch (_) {} });

  registerHook('console:settingInput', ({key, target}) => {
    if ((key === 'ocrVie' || key === 'ocrEng') && !cfg.ocrVie && !cfg.ocrEng) {
      cfg[key] = true;
      target.checked = true;
      toast('Phải chọn ít nhất 1 ngôn ngữ');
    }
  });

  registerHook('console:settingChanged', ({key}) => {
    if (key === 'wip' && cfg.wip) {
      ocrQueue.reapplyAll();
      ocrQueue.forceScan();
    }
    if (key === 'qBox' && cfg.replaceBubble) {
      ocrQueue.restoreBubbles();
      ocrQueue.reapplyAll();
    }
    if (key === 'replaceBubble') {
      if (cfg.replaceBubble) ocrQueue.reapplyAll();
      else ocrQueue.restoreBubbles();
    }
  });
}

function mountOcrUI({$, $$, pill, appendSectionHtml}) {
  const html = `
        ${tgHtml(['wip', 'Tự quét ảnh (OCR)', 'Bot trả lời bằng ảnh → đọc thành chữ'], cfg)}
        ${tgHtml(['replaceBubble', 'Thay ảnh bằng chữ', 'Hiện chữ + giữ hình vẽ ngay trong bong bóng', 1], cfg)}
        ${tgHtml(['autoCopy', 'Tự copy chữ', 'Quét xong copy vào clipboard', 1], cfg)}
        ${tgHtml(['qBox', 'Hộp trắng cho câu hỏi', 'Khung "Câu hỏi:" giống bản gốc của bot', 1], cfg)}
        <h4 class="mt">OCR engine</h4>
        <div class="fld"><span>Ngôn ngữ đọc</span><span class="inl"><label class="chk"><input type="checkbox" data-k="ocrVie" ${cfg.ocrVie !== false ? 'checked' : ''}>Tiếng Việt</label><label class="chk"><input type="checkbox" data-k="ocrEng" ${cfg.ocrEng !== false ? 'checked' : ''}>English</label></span></div>
        <div class="fld"><span>Luồng song song</span>
          <select data-k="ocrThreads">${[[0, 'Tự động (theo ảnh / RAM)'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [6, '6'], [8, '8']].map(([v, l]) => `<option value="${v}" ${+cfg.ocrThreads === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <label class="tg" data-tg="ocrHub"><div><b>Giữ OCR sẵn trong nền</b><span>Tái sử dụng worker; không mở tab phụ</span></div><input type="checkbox" data-k="ocrHub" ${cfg.ocrHub ? 'checked' : ''}><i class="sl"></i></label>
        <div class="fld"><span>Giải phóng worker sau</span>
          <select data-k="hubIdle">${[[3, '3 phút'], [10, '10 phút'], [30, '30 phút'], [0, 'Không tự đóng']].map(([v, l]) => `<option value="${v}" ${+cfg.hubIdle === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <button class="sm wide" id="rk-hubclose">Giải phóng OCR</button>
        <button class="sm wide" id="rc-ocr-reset" type="button" aria-describedby="rc-ocr-reset-hint">Đặt lại OCR</button>
        <p id="rc-ocr-reset-hint" role="status">Dừng OCR trên các tab và tải lại trang này để thử lại. Giữ nguyên cài đặt.</p>
        <button class="sm wide" id="rk-probe">Dò nguồn LaTeX trong các tin nhắn</button>
        <div class="stat" id="stat"></div>`;

  appendSectionHtml('ocr', html);

  const stat = $('#stat');
  const resetOcrButton = $('#rc-ocr-reset');
  const resetOcrHint = $('#rc-ocr-reset-hint');

  $('#rk-probe')?.addEventListener('click', () => runAction('sourceFirst:probeLatex'));
  $('#rk-hubclose')?.addEventListener('click', () => {
    closeHub();
    toast('Đã yêu cầu giải phóng OCR khi quét xong');
  });

  resetOcrButton?.addEventListener('click', async () => {
    resetOcrButton.disabled = true;
    resetOcrButton.textContent = 'Đang đặt lại OCR…';
    try {
      await RC.flush();
      await RC.ocrReset();
      location.reload();
    } catch (error) {
      resetOcrHint.textContent = 'Không đặt lại được OCR: ' + error.message;
      resetOcrButton.disabled = false;
      resetOcrButton.textContent = 'Đặt lại OCR';
    }
  });

  const render = () => {
    try {
      const working = ocrQueue.queue.length > 0;
      pill.className = 'btn pill' + (working ? ' busy' : (cfg.wip || cfg.sourceFirst) ? ' on' : '');
      $('#pt').textContent = working ? 'Đang đọc…' : cfg.sourceFirst ? 'Chữ gốc' : 'OCR';
      pill.title = cfg.sourceFirst
        ? 'Ưu tiên văn bản gốc · OCR dự phòng · click để tắt'
        : cfg.wip
          ? 'Tự quét ảnh: BẬT · click để tắt · chuột phải: quét ép tin mới nhất'
          : 'Tự quét ảnh: tắt · click để bật';
      const hubTxt = hubAlive()
        ? 'OCR nền: ' + GM_getValue('rc_ocr_hub_info', '')
        : 'OCR nền sẵn sàng · không mở tab phụ';
      const lastPreview = ocrQueue.getLastPreview();
      stat.textContent = (working ? '🔎 Đang quét ' + ocrQueue.queue.length + ' ảnh… · ' : '') +
        hubTxt +
        (working ? '' : ' · Gần nhất: ' + lastPreview + (lastPreview.length >= 120 ? '…' : ''));
      $$('.tg.sub').forEach(t => t.classList.toggle('off', !(cfg.wip || cfg.sourceFirst)));
      for (const k of ['sourceFirst', 'wip']) {
        const cb = $('input[data-k="' + k + '"]');
        if (cb) cb.checked = !!cfg[k];
      }
    } catch (e) {
      log('⚠ render UI lỗi:', e);
      try { stat.textContent = '⚠ ' + ((e && e.message) || e); } catch (_) {}
    }
  };
  renderStatusFn = render;

  pill.addEventListener('click', () => {
    if (cfg.sourceFirst) { cfg.sourceFirst = false; cfg.wip = false; }
    else cfg.wip = !cfg.wip;
    save();
    render();
    const cb = $('input[data-k="wip"]');
    if (cb) cb.checked = cfg.wip;
    toast(cfg.wip ? '🔎 OCR bật: tự quét ảnh mới' : '🔎 OCR tắt');
    if (cfg.wip) ocrQueue.forceScan();
  });

  pill.addEventListener('contextmenu', e => {
    e.preventDefault();
    ocrQueue.forceScan();
  });

  setInterval(render, 800);
  render();
}

return { initOcrRuntime, mountOcrUI };
})();

// --- src/features/updates/page-trigger.js ---
const __m10 = (() => {
// Updates console header button (#rc-open-updates) and status message.
const { registerAction } = __m14;

function mountUpdatesTrigger({$, tablist}) {
  const updateGroup = document.createElement('div');
  updateGroup.className = 'console-updates';
  const updateButton = document.createElement('button');
  updateButton.type = 'button';
  updateButton.id = 'rc-open-updates';
  updateButton.className = 'sm ui-btn ui-btn-sm';
  updateButton.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.1 7a7 7 0 0 1 11.6-1L20 9M4 15l2.3 3A7 7 0 0 0 17.9 17"/></svg><span>Cập nhật</span>';
  updateButton.setAttribute('aria-label', 'Kiểm tra cập nhật');
  updateButton.title = 'Kiểm tra cập nhật';

  const updateStatus = document.createElement('p');
  updateStatus.setAttribute('role', 'status');

  updateButton.addEventListener('click', async () => {
    updateButton.disabled = true;
    updateStatus.textContent = '';
    updateButton.setAttribute('aria-busy', 'true');
    try {
      await RC.openUpdates();
    } catch {
      updateStatus.textContent = 'Không mở được cập nhật. Hãy tải lại tiện ích và làm mới EduNext.';
    } finally {
      updateButton.disabled = false;
      updateButton.removeAttribute('aria-busy');
    }
  });

  $('.hd .x').before(updateButton);
  updateGroup.append(updateStatus);
  tablist.before(updateGroup);

  registerAction('updates:open', () => updateButton.click());
}

return { mountUpdatesTrigger };
})();

// --- src/features/music/music-player.js ---
const __m31 = (() => {
// Floating YouTube / Spotify player widget with 48px corner minimize icon.
const { cfg, save } = __m1;

function musicLink(raw) {
  let u;
  try { u = new URL(raw.trim()); } catch (_) { throw Error('Dán link HTTPS của YouTube hoặc Spotify.'); }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) throw Error('Link không hợp lệ.');
  const h = u.hostname.toLowerCase();
  if (h === 'open.spotify.com') {
    const m = u.pathname.match(/^\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]{22})\/?$/);
    if (!m) throw Error('Dùng link chia sẻ đầy đủ từ open.spotify.com.');
    return {src: 'https://open.spotify.com/embed/' + m[1] + '/' + m[2], url: 'https://open.spotify.com/' + m[1] + '/' + m[2], name: 'Spotify', height: 352};
  }
  let id, list;
  if (h === 'youtu.be') id = u.pathname.slice(1);
  else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'www.youtube-nocookie.com'].includes(h)) {
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    else id = u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})\/?$/)?.[1];
    list = u.searchParams.get('list');
  } else {
    throw Error('Chỉ hỗ trợ link YouTube và open.spotify.com.');
  }
  if (id && !/^[\w-]{11}$/.test(id)) throw Error('ID video không hợp lệ.');
  if (list && !/^[\w-]{10,100}$/.test(list)) throw Error('Playlist không hợp lệ.');
  if (!id && !list) throw Error('Không tìm thấy video hoặc playlist trong link.');
  const src = new URL('https://www.youtube.com/embed/' + (id || 'videoseries'));
  src.searchParams.set('playsinline', '1');
  if (list) src.searchParams.set('list', list);
  return {
    src: src.href,
    url: id ? 'https://www.youtube.com/watch?v=' + id : 'https://www.youtube.com/playlist?list=' + list,
    name: 'YouTube',
    height: 220,
  };
}

function mountMusicPlayer({root, $}) {
  const musicInput = $('#rc-music-url');
  const musicStatus = $('#rc-music-status');
  musicInput.value = typeof cfg.musicUrl === 'string' ? cfg.musicUrl : '';

  const musicBox = document.createElement('div');
  musicBox.hidden = true;
  musicBox.style.cssText = 'position:fixed;right:16px;bottom:16px;width:min(380px,calc(100vw - 32px));background:var(--bg,#111827);color:var(--fg,#fff);border:1px solid var(--line,#475569);border-radius:12px;box-shadow:0 0 16px #0006;overflow:hidden;z-index:10';
  const musicBar = document.createElement('div');
  musicBar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 14px 6px';
  const musicName = document.createElement('span');
  const musicClose = document.createElement('button');
  musicClose.className = 'sm';
  musicName.style.cssText = 'font:600 13px system-ui;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;flex:1';
  const clock = document.createElement('span');
  clock.textContent = '0:00 / —';
  clock.style.cssText = 'font:11px system-ui;font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--mut)';

  const expand = document.createElement('button');
  expand.className = 'sm';
  expand.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 15 6-6 6 6"/></svg>';
  expand.style.cssText = 'display:grid;place-items:center;width:32px;height:32px;flex:0 0 32px;padding:0;line-height:0';

  const playIcon = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M8 5.8c0-.8.9-1.3 1.6-.9l10 6.2a1 1 0 0 1 0 1.8l-10 6.2c-.7.4-1.6-.1-1.6-.9z"/></svg>';
  const pauseIcon = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>';
  const play = document.createElement('button');
  play.className = 'sm';
  play.innerHTML = playIcon;
  play.title = 'Phát / tạm dừng';
  play.setAttribute('aria-label', 'Phát');
  play.style.cssText = 'display:grid;place-items:center;width:38px;height:38px;flex:0 0 38px;padding:0;border-radius:11px;line-height:0';
  play.disabled = true;

  const seek = document.createElement('input');
  seek.type = 'range';
  seek.min = 0;
  seek.max = 100;
  seek.value = 0;
  seek.step = 0.1;
  seek.disabled = true;
  seek.setAttribute('aria-label', 'Tua nhạc');
  seek.style.cssText = 'width:100%;margin:0;accent-color:var(--acc,#60a5fa);--fill:0%;background:linear-gradient(to right,var(--acc,#60a5fa) var(--fill),#60646c var(--fill))';

  const controls = document.createElement('div');
  controls.style.cssText = 'display:flex;gap:10px;align-items:center;padding:0 14px 12px';
  controls.append(play, seek);

  musicClose.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18"/></svg>';
  musicClose.style.cssText = expand.style.cssText;
  musicClose.title = 'Dừng và đóng';
  musicClose.setAttribute('aria-label', 'Dừng và đóng nhạc');

  const minimize = document.createElement('button');
  minimize.className = 'sm';
  minimize.id = 'rc-music-minimize';
  minimize.title = 'Thu nhỏ trình phát';
  minimize.setAttribute('aria-label', minimize.title);
  minimize.style.cssText = expand.style.cssText;
  minimize.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 12h12"/></svg>';

  const musicMini = document.createElement('button');
  musicMini.id = 'rc-music-mini';
  musicMini.title = 'Mở lại trình phát';
  musicMini.setAttribute('aria-label', musicMini.title);
  musicMini.style.cssText = 'display:none;position:fixed;right:16px;bottom:16px;width:48px;height:48px;padding:0;place-items:center;background:var(--bg,#111827);color:var(--fg,#fff);border:1px solid var(--line,#475569);border-radius:10px;box-shadow:0 0 16px #0006;cursor:pointer;z-index:10';
  musicMini.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 18V5l11-2v13M9 9l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="17" cy="16" rx="3" ry="2.5"/></svg>';

  minimize.addEventListener('click', () => { musicBox.hidden = true; musicMini.style.display = 'grid'; musicMini.focus(); });
  musicMini.addEventListener('click', () => { musicMini.style.display = 'none'; musicBox.hidden = false; minimize.focus(); });
  musicBar.append(musicName, clock, expand, minimize, musicClose);
  musicBox.append(musicBar, controls);
  root.querySelector('.w').append(musicBox, musicMini);

  let controller = null, provider = '', paused = true, duration = 0, poll = null, generation = 0, expanded = false;
  const fmt = s => (Number.isFinite(s) ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : '—');
  const update = (pos, dur, isPaused) => {
    duration = Number(dur) || 0;
    paused = !!isPaused;
    clock.textContent = fmt(Number(pos) || 0) + ' / ' + (duration ? fmt(duration) : '—');
    seek.disabled = duration <= 0;
    seek.max = duration || 100;
    if (!seek.matches(':active')) {
      seek.value = Number(pos) || 0;
      seek.style.setProperty('--fill', 100 * Number(seek.value) / Number(seek.max) + '%');
    }
    const label = paused ? 'Phát' : 'Tạm dừng';
    if (play.getAttribute('aria-label') !== label) {
      play.innerHTML = paused ? playIcon : pauseIcon;
      play.setAttribute('aria-label', label);
    }
  };

  let musicFrame = null;
  function showPlayer(show) {
    expanded = show;
    if (musicFrame) musicFrame.style.display = show ? 'block' : 'none';
    expand.setAttribute('aria-label', show ? 'Ẩn video' : 'Hiện video');
    expand.firstElementChild.style.transform = show ? 'rotate(180deg)' : 'rotate(0deg)';
    expand.title = show ? 'Thu gọn trình phát' : 'Hiện trình phát';
    expand.setAttribute('aria-expanded', String(show));
  }

  const apiPromises = {};
  function sdk(kind) {
    if (kind === 'YouTube' && window.YT?.Player) return Promise.resolve(window.YT);
    if (apiPromises[kind]) return apiPromises[kind];
    apiPromises[kind] = new Promise((resolve, reject) => {
      const callback = kind === 'YouTube' ? 'onYouTubeIframeAPIReady' : 'onSpotifyIframeApiReady';
      const previous = window[callback];
      const script = document.createElement('script');
      let timer;
      const fail = () => { clearTimeout(timer); delete apiPromises[kind]; reject(Error('Không tải được trình phát. Thử lại hoặc mở dịch vụ gốc.')); };
      window[callback] = api => {
        clearTimeout(timer);
        try { if (typeof previous === 'function') previous(api); } catch (_) {}
        resolve(kind === 'YouTube' ? window.YT : api);
      };
      script.src = kind === 'YouTube' ? 'https://www.youtube.com/iframe_api' : 'https://open.spotify.com/embed/iframe-api/v1';
      script.onerror = fail;
      timer = setTimeout(fail, 20000);
      document.head.append(script);
    });
    return apiPromises[kind];
  }

  const stopMusic = () => {
    generation++;
    clearInterval(poll);
    poll = null;
    try { controller?.destroy(); } catch (_) {}
    controller = null;
    musicFrame?.remove();
    musicFrame = null;
    musicBox.hidden = true;
    musicMini.style.display = 'none';
    play.disabled = true;
    seek.disabled = true;
    update(0, 0, true);
    musicStatus.textContent = 'Đã dừng nhạc.';
  };

  expand.addEventListener('click', () => { showPlayer(!expanded); });
  play.addEventListener('click', () => {
    if (!controller) return;
    if (provider === 'YouTube') { if (paused) controller.playVideo(); else controller.pauseVideo(); }
    else controller.togglePlay();
  });
  seek.addEventListener('change', () => {
    if (!controller || !duration) return;
    const seconds = Math.min(duration, Math.max(0, Number(seek.value)));
    if (provider === 'YouTube') controller.seekTo(seconds, true);
    else controller.seek(seconds);
  });
  musicClose.addEventListener('click', stopMusic);
  $('#rc-music-stop').addEventListener('click', stopMusic);

  $('#rc-music-load').addEventListener('click', async () => {
    try {
      const link = musicLink(musicInput.value);
      stopMusic();
      const token = generation;
      cfg.musicUrl = link.url;
      save();
      provider = link.name;
      musicName.textContent = link.name;
      musicBox.hidden = false;
      musicStatus.textContent = 'Đang tải trình phát…';
      const a = $('#rc-music-external');
      a.href = link.url;
      a.hidden = false;
      const api = await sdk(link.name);
      if (token !== generation) return;
      const mount = document.createElement('div');
      musicFrame = mount;
      musicBox.insertBefore(mount, musicBar);
      if (link.name === 'YouTube') {
        const embed = new URL(link.src);
        controller = new api.Player(mount, {
          width: '100%',
          height: 220,
          videoId: embed.pathname.split('/').pop() === 'videoseries' ? undefined : embed.pathname.split('/').pop(),
          playerVars: {playsinline: 1, origin: location.origin, ...(embed.searchParams.get('list') ? {listType: 'playlist', list: embed.searchParams.get('list')} : {})},
          events: {
            onReady: e => {
              if (token !== generation) { e.target.destroy(); return; }
              controller = e.target;
              musicFrame = controller.getIframe();
              musicFrame.title = 'YouTube player';
              play.disabled = false;
              showPlayer(false);
              controller.playVideo();
              musicStatus.textContent = 'Đã yêu cầu phát. Ẩn video vẫn tiếp tục phát nhạc.';
              poll = setInterval(() => {
                if (token !== generation) return;
                const d = controller.getVideoData();
                musicName.textContent = d?.title || 'YouTube';
                musicName.title = musicName.textContent;
                update(controller.getCurrentTime(), controller.getDuration(), controller.getPlayerState() !== 1);
              }, 500);
            },
            onStateChange: e => { if (token === generation) update(controller.getCurrentTime(), controller.getDuration(), e.data !== 1); },
            onAutoplayBlocked: () => { if (token === generation) musicStatus.textContent = 'Trình duyệt chặn tự phát. Bấm nút Play để nghe.'; },
            onError: () => { if (token === generation) musicStatus.textContent = 'YouTube không phát được video này. Dùng link dịch vụ gốc bên dưới.'; },
          },
        });
      } else {
        api.createController(mount, {uri: link.url, width: '100%', height: 152}, c => {
          if (token !== generation) { c.destroy(); return; }
          controller = c;
          musicFrame = musicBox.querySelector('iframe') || mount;
          play.disabled = false;
          showPlayer(false);
          musicStatus.textContent = 'Sẵn sàng. Nếu trình duyệt chặn phát, mở rộng player và bấm Play.';
          c.addListener('ready', () => {
            if (token === generation) {
              c.play();
              musicStatus.textContent = 'Đã yêu cầu phát. Nếu chưa nghe được, mở player và bấm Play.';
            }
          });
          c.addListener('playback_update', e => {
            if (token === generation) update(e.data.position / 1000, e.data.duration / 1000, e.data.isPaused);
          });
        });
        fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent(link.url))
          .then(r => (r.ok ? r.json() : null))
          .then(meta => {
            if (token === generation && meta?.title) {
              musicName.textContent = meta.title;
              musicName.title = meta.title;
            }
          })
          .catch(() => {});
      }
    } catch (e) {
      musicStatus.textContent = e.message;
    }
  });

  musicInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); $('#rc-music-load').click(); }
  });
}

return { musicLink, mountMusicPlayer };
})();

// --- src/features/music/index.js ---
const __m11 = (() => {
// Music companion panel (#rc-music-toggle launcher + #rc-music-settings popover).
const { registerAction } = __m14;
const { mountMusicPlayer } = __m31;

function mountMusicUI(consoleCtx) {
  const {$, panel, layoutCompanions} = consoleCtx;

  const musicIcon = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-eighth-notes preview-icon" aria-hidden="true"><path d="M21 16V3a1 1 0 0 0-1.28-.96l-10 2.917a1 1 0 0 0-.72.96V19"/><circle cx="18" cy="16" r="3"/><circle cx="6" cy="19" r="3"/></svg>';

  const musicSettings = document.createElement('div');
  musicSettings.className = 'music-settings';
  musicSettings.id = 'rc-music-settings';
  musicSettings.hidden = true;
  musicSettings.setAttribute('data-rc-panel', 'music');
  musicSettings.setAttribute('popover', 'manual');
  musicSettings.setAttribute('aria-label', 'Nhạc');
  musicSettings.innerHTML = `
    <header class="music-heading">${musicIcon}<h2>Nhạc</h2><button type="button" class="ui-btn ui-btn-ghost" aria-label="Đóng bảng nhạc">×</button></header>
    <h4>YouTube / Spotify</h4>
    <input id="rc-music-url" type="url" aria-label="Link YouTube / Spotify" placeholder="Dán link bài hát / playlist" style="box-sizing:border-box;width:100%;padding:9px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--fg)">
    <div class="row2 mt"><button class="sm fl" id="rc-music-load">Mở trình phát</button><button class="sm" id="rc-music-stop">Dừng</button></div>
    <div class="stat" id="rc-music-status">Không tự phát khi tải trang. Spotify có thể chỉ phát bản nghe thử; một số video không cho nhúng.</div>
    <a id="rc-music-external" target="_blank" rel="noopener noreferrer" hidden>Mở trên dịch vụ gốc ↗</a>`;

  const musicToggle = document.createElement('button');
  musicToggle.id = 'rc-music-toggle';
  musicToggle.type = 'button';
  musicToggle.className = 'ui-btn';
  musicToggle.setAttribute('data-rc-launcher', '2');
  musicToggle.innerHTML = musicIcon;
  musicToggle.title = 'Nhạc';
  musicToggle.setAttribute('aria-label', 'Mở bảng nhạc');
  musicToggle.setAttribute('aria-controls', musicSettings.id);
  musicToggle.setAttribute('aria-expanded', 'false');

  $('.w').append(musicToggle, musicSettings);
  const musicDismiss = musicSettings.querySelector('.music-heading button');

  const closeMusicSettings = (focus = true) => {
    if (musicSettings.matches(':popover-open')) musicSettings.hidePopover();
    musicSettings.hidden = true;
    musicToggle.setAttribute('aria-expanded', 'false');
    musicToggle.hidden = !panel.classList.contains('open');
    layoutCompanions();
    if (focus) musicToggle.focus({preventScroll: true});
  };

  const positionMusic = () => {
    const shown = panel.classList.contains('open');
    musicToggle.hidden = !shown || !musicSettings.hidden;
    if (!shown) closeMusicSettings(false);
    layoutCompanions();
  };

  musicToggle.addEventListener('click', () => {
    if (musicSettings.matches(':popover-open')) return closeMusicSettings();
    musicSettings.hidden = false;
    positionMusic();
    musicSettings.showPopover();
    musicToggle.setAttribute('aria-expanded', 'true');
    musicDismiss.focus({preventScroll: true});
  });

  musicDismiss.addEventListener('click', () => closeMusicSettings());

  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && musicSettings.matches(':popover-open')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      closeMusicSettings();
    }
  }, true);

  new ResizeObserver(positionMusic).observe(panel);
  panel.addEventListener('animationend', positionMusic);
  panel.addEventListener('transitionend', positionMusic);
  new MutationObserver(positionMusic).observe(panel, {attributes: true, attributeFilter: ['class', 'style']});
  window.addEventListener('resize', positionMusic);
  positionMusic();

  mountMusicPlayer(consoleCtx);

  registerAction('music:open', () => {
    if (musicToggle.getAttribute('aria-expanded') !== 'true') musicToggle.click();
  });
}

return { mountMusicUI };
})();

// --- src/features/command/index.js ---
const __m12 = (() => {
// Explicit command shell (rc-sh) for the settings companion row. User input
// only selects handlers from this registry; it is never evaluated as JavaScript.
const { runAction, registerHook } = __m14;
const { cfg, save } = __m1;

function mountCommandUI({root, $, panel, setTab, togglePanel, layoutCompanions}) {
  const commandToggle = document.createElement('button');
  commandToggle.type = 'button';
  commandToggle.id = 'rc-command-toggle';
  commandToggle.className = 'ui-btn';
  commandToggle.setAttribute('data-rc-launcher', '0');
  commandToggle.setAttribute('aria-label', 'Mở bảng lệnh');
  commandToggle.setAttribute('aria-controls', 'rc-command-panel');
  commandToggle.setAttribute('aria-expanded', 'false');
  commandToggle.title = 'Lệnh (Alt+K)';
  commandToggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 9 3 3-3 3"/><path d="M13 15h3"/><rect x="3" y="4" width="18" height="16" rx="3"/></svg>';

  const commandPanel = document.createElement('dialog');
  commandPanel.id = 'rc-command-panel';
  commandPanel.className = 'rc-command-panel';
  commandPanel.hidden = true;
  commandPanel.dataset.exit = 'ok';
  commandPanel.setAttribute('data-rc-panel', 'command');
  commandPanel.setAttribute('popover', 'manual');
  commandPanel.setAttribute('aria-labelledby', 'rc-command-title');

  // Titlebar chrome
  const heading = document.createElement('header');
  heading.className = 'rc-command-heading';
  const liveDot = document.createElement('span');
  liveDot.className = 'rc-term-dot';
  liveDot.setAttribute('aria-hidden', 'true');
  const icon = document.createElement('span');
  icon.className = 'rc-terminal-icon';
  icon.innerHTML = commandToggle.innerHTML;
  icon.setAttribute('aria-hidden', 'true');
  const title = document.createElement('h2');
  title.id = 'rc-command-title';
  title.textContent = 'rc-sh';
  const cwdBadge = document.createElement('span');
  cwdBadge.className = 'rc-command-cwd';
  cwdBadge.textContent = '~theme';
  const spacer = document.createElement('span');
  spacer.className = 'rc-command-spacer';
  spacer.setAttribute('aria-hidden', 'true');
  const kicker = document.createElement('kbd');
  kicker.className = 'rc-command-kicker';
  kicker.textContent = 'Alt+K';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'ui-btn ui-btn-ghost';
  close.textContent = '×';
  close.setAttribute('aria-label', 'Đóng bảng lệnh');
  heading.append(liveDot, icon, title, cwdBadge, spacer, kicker, close);

  // Body
  const body = document.createElement('div');
  body.className = 'rc-command-body';

  const transcript = document.createElement('ol');
  transcript.id = 'rc-command-history';
  transcript.className = 'rc-command-history';
  transcript.setAttribute('role', 'log');
  transcript.setAttribute('aria-live', 'polite');
  transcript.setAttribute('aria-relevant', 'additions');
  transcript.tabIndex = 0;
  transcript.setAttribute('aria-label', 'Kết quả lệnh');

  const suggestions = document.createElement('ul');
  suggestions.id = 'rc-command-suggestions';
  suggestions.className = 'rc-command-suggestions';
  suggestions.setAttribute('aria-label', 'Lệnh gợi ý');
  suggestions.hidden = true;

  const search = document.createElement('search');
  search.className = 'rc-command-search';
  const form = document.createElement('form');
  form.noValidate = true;
  const label = document.createElement('label');
  label.className = 'rc-command-label';
  label.htmlFor = 'rc-command-input';
  label.textContent = 'Nhập lệnh';

  const prompt = document.createElement('span');
  prompt.className = 'rc-terminal-prompt';
  prompt.setAttribute('aria-hidden', 'true');
  const promptArrow = document.createElement('span');
  promptArrow.className = 'rc-prompt-arrow';
  promptArrow.textContent = '➜';
  const promptCwd = document.createElement('span');
  promptCwd.className = 'rc-prompt-cwd';
  promptCwd.textContent = '~theme';
  prompt.append(promptArrow, promptCwd);

  const inputWrap = document.createElement('div');
  inputWrap.className = 'rc-command-input-wrap';
  const ghost = document.createElement('span');
  ghost.className = 'rc-command-ghost';
  ghost.setAttribute('aria-hidden', 'true');
  const ghostPrefix = document.createElement('span');
  ghostPrefix.className = 'rc-ghost-prefix';
  const ghostSuffix = document.createElement('span');
  ghostSuffix.className = 'rc-ghost-suffix';
  ghost.append(ghostPrefix, ghostSuffix);

  const input = document.createElement('input');
  input.id = 'rc-command-input';
  input.type = 'text';
  input.className = 'ui-input';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.placeholder = 'gõ help hoặc ls...';
  input.setAttribute('aria-describedby', 'rc-command-help rc-command-status');
  inputWrap.append(ghost, input);

  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'ui-btn rc-terminal-submit';
  submit.textContent = '↵';
  submit.setAttribute('aria-label', 'Run command');
  form.append(label, prompt, inputWrap, submit);
  search.append(form);

  // Statusline footer
  const help = document.createElement('footer');
  help.id = 'rc-command-help';
  help.className = 'rc-command-help';
  const statusLeft = document.createElement('span');
  statusLeft.className = 'rc-statusline-left';
  const exitBadge = document.createElement('span');
  exitBadge.className = 'rc-exit-badge';
  exitBadge.textContent = 'exit 0';
  const cmdCount = document.createElement('span');
  cmdCount.className = 'rc-cmd-count';
  cmdCount.textContent = '0 cmds';
  statusLeft.append(exitBadge, cmdCount);
  const hints = document.createElement('span');
  hints.className = 'rc-statusline-hints';
  hints.textContent = 'Tab · ↑↓ · ^L · ^C';
  help.append(statusLeft, hints);

  const status = document.createElement('p');
  status.id = 'rc-command-status';
  status.className = 'rc-command-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.textContent = 'Sẵn sàng.';

  const SECRET_TIP_CHANCE = 0.05;
  const NORMAL_TIPS = Object.freeze([
    ['Gõ ', {code: 'help'}, ' hoặc ', {code: 'help <lệnh>'}, ' để xem hướng dẫn chi tiết từng lệnh.'],
    ['Gõ ', {code: 'ls'}, ' để liệt kê nhanh tất cả lệnh dạng lưới.'],
    ['Nhấn ', {code: 'Alt+K'}, ' để bật/tắt nhanh bảng lệnh mọi lúc.'],
    ['Dùng ', {code: 'Tab'}, ' hoặc ', {code: '→'}, ' để tự động điền gợi ý lệnh.'],
    ['Ghép nhiều lệnh bằng ', {code: '&&'}, ' hoặc ', {code: ';'}, ' (vd: ', {code: 'theme pink && tab text'}, ').'],
    ['Thử ', {code: 'theme pink'}, ' hoặc ', {code: 'help theme'}, ' để đổi bảng màu nhanh.'],
    ['Gõ ', {code: 'mode auto'}, ' để màu giao diện tự khớp theo hình nền.'],
    ['Gõ ', {code: 'size wide'}, ' để mở rộng bảng cài đặt.'],
    ['Gõ ', {code: 'ocr scan'}, ' để quét lại ảnh mới nhất ngay lập tức.'],
    ['Gõ ', {code: 'status'}, ' để xem nhanh cấu hình và bảng màu hiện tại.'],
    ['Dùng ', {code: '^L'}, ' để xoá màn hình và ', {code: '^C'}, ' để huỷ dòng đang gõ.'],
    ['Gõ ', {code: 'tip'}, ' bất cứ lúc nào để xem một mẹo ngẫu nhiên khác.'],
  ]);
  const SECRET_TIPS = Object.freeze([
    ['Thử gõ ', {code: 'rainbow on'}, ' để biến cả trang web thành cầu vồng chuyển động...'],
    ['Thử gõ ', {code: 'blur preset vapor'}, ' để bật kính mờ sâu vượt giới hạn UI...'],
    ['Khẩn cấp? Gõ ', {code: 'panic'}, ' hoặc ', {code: 'panic --stealth'}, ' để ẩn sạch mọi bảng trong tích tắc...'],
  ]);
  const buildTipNode = () => {
    const isSecret = Math.random() < SECRET_TIP_CHANCE;
    const pool = isSecret ? SECRET_TIPS : NORMAL_TIPS;
    const parts = pool[Math.floor(Math.random() * pool.length)];
    const el = document.createElement('p');
    el.className = 'rc-cmd-tip' + (isSecret ? ' is-secret' : '');
    const badge = document.createElement('span');
    badge.className = 'rc-tip-badge';
    badge.textContent = isSecret ? 'SECRET' : 'TIP';
    el.append(badge, ' ');
    parts.forEach(part => {
      if (typeof part === 'string') el.append(part);
      else {
        const code = document.createElement('code');
        code.textContent = part.code;
        el.append(code);
      }
    });
    return el;
  };

  const appendWelcome = () => {
    const welcome = document.createElement('li');
    welcome.className = 'rc-command-line output';
    const banner = document.createElement('div');
    banner.className = 'rc-command-banner';
    const bannerTitle = document.createElement('p');
    bannerTitle.className = 'rc-banner-title';
    const bannerTag = document.createElement('span');
    bannerTag.className = 'rc-banner-tag';
    bannerTag.textContent = 'rc-sh';
    const bannerName = document.createElement('span');
    bannerName.textContent = 'Ultimate RC Shell';
    bannerTitle.append(bannerTag, bannerName);
    const bannerSub = document.createElement('p');
    bannerSub.className = 'rc-banner-sub';
    bannerSub.append('Gõ ');
    const cHelp = document.createElement('code');
    cHelp.textContent = 'help';
    const cStatus = document.createElement('code');
    cStatus.textContent = 'status';
    const cLs = document.createElement('code');
    cLs.textContent = 'ls';
    bannerSub.append(cHelp, ', ', cStatus, ' hoặc ', cLs, ' để bắt đầu.');
    banner.append(bannerTitle, bannerSub, buildTipNode());
    welcome.append(banner);
    transcript.append(welcome);
  };
  appendWelcome();

  body.append(transcript, suggestions, search, help, status);
  commandPanel.append(heading, body);
  $('.w').append(commandToggle, commandPanel);

  // State
  let commandHistory = [];
  let historyIndex = -1;
  let historyDraft = '';
  let executedCount = 0;
  let lastExitCode = 0;
  let currentGhostSuffix = '';
  let currentMatches = [];
  let activeSuggestion = -1;

  // Shell-only runtime power state (kept outside DEFAULTS to preserve backup's 41-key schema).
  const deepBlur = {sat: null, bright: null, contrast: null, bubbles: 0, page: 0};
  const rainbowState = {on: false, style: 'rgb', speed: 1.7, scope: 'full'};

  const RAINBOW_STYLES = Object.freeze({
    rgb: '#ff004c,#ff8c00,#ffe600,#00e676,#00b0ff,#7c4dff,#ff00aa,#ff004c',
    neon: '#ff00ff,#00f5ff,#39ff14,#ffe600,#ff007f,#ff00ff',
    pastel: '#ff9a9e,#fad0c4,#fbc2eb,#a6c1ee,#84fab0,#8fd3f4,#ff9a9e',
    cyber: '#00f5ff,#0080ff,#7c3aed,#ec4899,#f43f5e,#00f5ff',
    aurora: '#00ff87,#60efff,#4f46e5,#a855f7,#ec4899,#00ff87',
  });
  const BLUR_PRESETS = Object.freeze({
    frost: {bgBlur: 24, glass: true, glassBlur: 28, glassAlpha: 45, sat: 160, bright: 108, contrast: 105, bubbles: 14, page: 16},
    vapor: {bgBlur: 36, glass: true, glassBlur: 32, glassAlpha: 38, sat: 200, bright: 112, contrast: 110, bubbles: 18, page: 22},
    crystal: {bgBlur: 12, glass: true, glassBlur: 18, glassAlpha: 28, sat: 140, bright: 105, contrast: 108, bubbles: 10, page: 10},
    obsidian: {bgBlur: 48, glass: true, glassBlur: 40, glassAlpha: 72, sat: 115, bright: 78, contrast: 118, bubbles: 20, page: 26},
  });

  const doubleStops = stops => {
    const list = stops.split(',');
    return list.concat(list.slice(1)).join(',');
  };
  const shellRootWrap = $('.w');
  const syncRainbowChrome = () => {
    const grad = 'linear-gradient(135deg,' + doubleStops(RAINBOW_STYLES[rainbowState.style] || RAINBOW_STYLES.rgb) + ')';
    const aiHost = document.querySelector('.rc-answer-host');
    if (rainbowState.on) {
      shellRootWrap.dataset.rainbow = 'on';
      shellRootWrap.dataset.rainbowScope = rainbowState.scope;
      shellRootWrap.style.setProperty('--rc-rainbow-grad', grad);
      shellRootWrap.style.setProperty('--rc-rainbow-speed', rainbowState.speed + 's');
      if (aiHost) {
        aiHost.dataset.rainbow = 'on';
        aiHost.style.setProperty('--rc-rainbow-grad', grad);
        aiHost.style.setProperty('--rc-rainbow-speed', rainbowState.speed + 's');
      }
    } else {
      delete shellRootWrap.dataset.rainbow;
      delete shellRootWrap.dataset.rainbowScope;
      shellRootWrap.style.removeProperty('--rc-rainbow-grad');
      shellRootWrap.style.removeProperty('--rc-rainbow-speed');
      if (aiHost) {
        delete aiHost.dataset.rainbow;
        aiHost.style.removeProperty('--rc-rainbow-grad');
        aiHost.style.removeProperty('--rc-rainbow-speed');
      }
    }
  };

  const hasDeepBlurOverride = () =>
    deepBlur.sat !== null || deepBlur.bright !== null || deepBlur.contrast !== null || deepBlur.bubbles > 0 || deepBlur.page > 0;

  const resetDeepBlur = () => {
    deepBlur.sat = null;
    deepBlur.bright = null;
    deepBlur.contrast = null;
    deepBlur.bubbles = 0;
    deepBlur.page = 0;
  };

  const buildBackdropFilter = blurPx => {
    const parts = ['blur(' + Math.max(0, blurPx) + 'px)'];
    if (deepBlur.sat !== null) parts.push('saturate(' + deepBlur.sat + '%)');
    if (deepBlur.bright !== null) parts.push('brightness(' + deepBlur.bright + '%)');
    if (deepBlur.contrast !== null) parts.push('contrast(' + deepBlur.contrast + '%)');
    return parts.join(' ');
  };

  registerHook('theme:pageCssAfter', () => {
    const chunks = [];
    if (hasDeepBlurOverride()) {
      const panelBlur = deepBlur.page > 0 ? deepBlur.page : Math.max(0, +cfg.glassBlur || 0);
      if (deepBlur.page > 0 || deepBlur.sat !== null || deepBlur.bright !== null || deepBlur.contrast !== null) {
        const filterVal = buildBackdropFilter(panelBlur);
        chunks.push(
          `html body .chat-popup, html body #lesson-sidebar, html body .cl-card, html body .MuiPaper-root, html body .ant-card { backdrop-filter:${filterVal} !important; -webkit-backdrop-filter:${filterVal} !important; }`
        );
      }
      if (deepBlur.bubbles > 0) {
        const bubbleFilter = buildBackdropFilter(deepBlur.bubbles);
        chunks.push(
          `html body .message-container { backdrop-filter:${bubbleFilter} !important; -webkit-backdrop-filter:${bubbleFilter} !important; }`
        );
      }
    }
    if (rainbowState.on) {
      const stops = doubleStops(RAINBOW_STYLES[rainbowState.style] || RAINBOW_STYLES.rgb);
      const dur = Math.max(0.2, Math.min(15, +rainbowState.speed || 1.7));
      chunks.push(`
@keyframes rc-rainbow-flow { 0%{background-position:0px 0px} 100%{background-position:200px 200px} }
@keyframes rc-rainbow-flow-bg { 0%{background-position:0 0,0px 0px} 100%{background-position:0 0,200px 200px} }
@keyframes rc-rainbow-hue { 0%{filter:hue-rotate(0deg)} 100%{filter:hue-rotate(360deg)} }
html body :is(.w-header-new-btn,.w-send-btn:not([disabled]),.ant-btn-primary,.ant-btn-color-primary.ant-btn-variant-solid,.w-segment--active,.cl-semester-nav__item--active,.cl-card__icon,.cl-card__badge,.cl-card__chat-btn,.cl-card__arrow,.cl-notice,.w-lesson-item--active,.w-lesson-item__index,.message-container.message-user,.MuiTabs-indicator) {
  background-image:linear-gradient(135deg,${stops}) !important;
  background-size:400px 400px !important;
  background-repeat:repeat !important;
  animation:rc-rainbow-flow ${dur}s linear infinite !important;
  border-color:transparent !important;
  color:#fff !important;
  text-shadow:0 1px 3px rgba(0,0,0,.45) !important;
}
html body .message-container.message-user :is(p,span,li,td,th,strong,em,code,a) { color:#fff !important; text-shadow:0 1px 2px rgba(0,0,0,.35) !important; }
html body .w-chat-input__card, html body #lesson-sidebar .w-lesson-item--active {
  border-color:rgba(168,85,247,.75) !important;
  box-shadow:0 0 0 1px rgba(56,189,248,.45),0 0 14px rgba(236,72,153,.28) !important;
  animation:rc-rainbow-hue ${dur}s linear infinite !important;
}`);
      if (rainbowState.scope === 'full' || rainbowState.scope === 'hyper') {
        chunks.push(`
html, body, html body .chat-overlay, html body .chat-window, html body .chat-popup, html body .chat-body, html body .chat-content, html body .left-navigation, html body .homepage-left-container, html body .MuiBox-root:has(.MuiPaper-root) {
  background-image:linear-gradient(135deg,${stops}) !important;
  background-size:400px 400px !important;
  background-repeat:repeat !important;
  animation:rc-rainbow-flow ${dur}s linear infinite !important;
}
html body :is(#lesson-sidebar,#lesson-sidebar > div:first-child,.w-chat-header,.chat-footer,.w-chat-input,.w-chat-input__card,.w-chat-input__intent-panel,.w-lesson-item,.w-sidebar-btn,.w-filter-badge,.w-chat-input__tabs,.w-chat-header__tools,.message-font-size-button,.cl-card,.cl-card__footer,.cl-semester-nav,.cl-semester-nav__header,.cl-toolbar__search-input,.cl-header__right button,.MuiPaper-root,.MuiTableCell-head,.table-header,.MuiTabs-root.edu-tabs-header,.MuiMenu-paper,.dropdown-menu,.modal-content,.ant-modal-content,.ant-card,.ant-dropdown-menu,.message-container.message-assistant,.rc-ocr-bubble) {
  background-image:linear-gradient(rgba(10,14,22,.52),rgba(10,14,22,.66)),linear-gradient(135deg,${stops}) !important;
  background-size:100% 100%,400px 400px !important;
  background-repeat:no-repeat,repeat !important;
  animation:rc-rainbow-flow-bg ${dur}s linear infinite !important;
  color:#f8fafc !important;
  border-color:rgba(255,255,255,.22) !important;
  backdrop-filter:blur(12px) saturate(1.25) !important;
  -webkit-backdrop-filter:blur(12px) saturate(1.25) !important;
}
html body :is(.message-container.message-assistant,.w-chat-header,.chat-footer,.w-chat-input,#lesson-sidebar,.cl-card,.cl-semester-nav,.cl-header,.cl-toolbar,.left-navigation,.MuiPaper-root,.ant-card,.MuiMenu-paper,.ant-dropdown-menu,.rc-ocr-bubble) :is(p,span,li,td,th,strong,em,code,a,h1,h2,h3,h4,button,label) {
  color:#f1f5f9 !important;
}`);
      }
      if (rainbowState.scope === 'hyper') {
        chunks.push(`
html body :is(.message-container.message-assistant,.cl-card,.MuiPaper-root,.ant-card) {
  border:1px solid rgba(125,211,252,.8) !important;
  box-shadow:0 0 0 1px rgba(236,72,153,.45),0 0 22px rgba(124,58,237,.45) !important;
  animation:rc-rainbow-flow-bg ${dur}s linear infinite, rc-rainbow-hue ${dur}s linear infinite !important;
}`);
      }
    }
    return chunks.join('\n');
  });

  const syncInputValue = (key, value) => {
    const control = root.querySelector('input[data-k="' + key + '"]');
    if (!control) return;
    if (control.type === 'checkbox') control.checked = Boolean(value);
    else control.value = String(value);
  };

  const clampNum = (raw, min, max, label) => {
    const num = Number(raw);
    if (!Number.isFinite(num) || num < min || num > max) {
      throw new Error(label + ' phải nằm trong khoảng ' + min + '–' + max + '.');
    }
    return Math.round(num);
  };

  const normalize = value => String(value || '').trim().toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

  const getCurrentTab = () => {
    const selected = root.querySelector('[role="tab"][aria-selected="true"]');
    return selected?.getAttribute('data-tab') || cfg.uiTab || 'theme';
  };
  const getCwd = () => '~' + getCurrentTab();
  const syncCwd = () => {
    const cwd = getCwd();
    cwdBadge.textContent = cwd;
    promptCwd.textContent = cwd;
  };

  const setExitCode = code => {
    lastExitCode = code;
    commandPanel.dataset.exit = code === 0 ? 'ok' : 'error';
    exitBadge.textContent = 'exit ' + code;
    exitBadge.classList.toggle('is-err', code !== 0);
  };
  const syncCmdCount = () => {
    cmdCount.textContent = executedCount + (executedCount === 1 ? ' cmd' : ' cmds');
  };

  const appendLine = (kind, value) => {
    const line = document.createElement('li');
    line.className = 'rc-command-line ' + kind;
    if (value instanceof Node) line.append(value);
    else line.textContent = value;
    transcript.append(line);
    while (transcript.children.length > 48) transcript.firstElementChild.remove();
    transcript.scrollTop = transcript.scrollHeight;
  };

  const appendEcho = (raw, cancelled = false) => {
    const line = document.createElement('li');
    line.className = 'rc-command-line command';
    const arrow = document.createElement('span');
    arrow.className = 'rc-echo-prompt' + (cancelled ? ' is-cancel' : '');
    arrow.textContent = '➜';
    const cwd = document.createElement('span');
    cwd.className = 'rc-echo-cwd';
    cwd.textContent = getCwd();
    line.append(arrow, cwd);
    const trimmed = String(raw || '').trim();
    if (trimmed) {
      const spaceIdx = trimmed.search(/\s/);
      const cmdPart = spaceIdx < 0 ? trimmed : trimmed.slice(0, spaceIdx);
      const argPart = spaceIdx < 0 ? '' : trimmed.slice(spaceIdx).trim();
      const cmdSpan = document.createElement('span');
      cmdSpan.className = 'rc-echo-cmd';
      cmdSpan.textContent = cmdPart;
      line.append(cmdSpan);
      if (argPart) {
        const argSpan = document.createElement('span');
        argSpan.className = 'rc-echo-args';
        argSpan.textContent = argPart;
        line.append(argSpan);
      }
    }
    if (cancelled) {
      const ctrl = document.createElement('span');
      ctrl.className = 'rc-echo-cancel';
      ctrl.textContent = '^C';
      line.append(ctrl);
    }
    transcript.append(line);
    while (transcript.children.length > 48) transcript.firstElementChild.remove();
    transcript.scrollTop = transcript.scrollHeight;
  };

  const closeCommand = (focus = true) => {
    if (commandPanel.matches(':popover-open')) commandPanel.hidePopover();
    commandPanel.hidden = true;
    commandToggle.hidden = !panel.classList.contains('open');
    commandToggle.setAttribute('aria-expanded', 'false');
    layoutCompanions();
    if (focus && !commandToggle.hidden) commandToggle.focus({preventScroll: true});
  };
  const positionCommand = () => {
    if (!panel.classList.contains('open')) return closeCommand(false);
    commandToggle.hidden = !panel.classList.contains('open') || !commandPanel.hidden;
    layoutCompanions();
  };
  const clickExisting = (selector, message) => {
    const control = root.querySelector(selector);
    if (!control) throw new Error(message || 'Không tìm thấy điều khiển này.');
    control.click();
  };
  const setToggle = (key, enabled) => {
    const control = root.querySelector('input[data-k="' + key + '"]');
    if (!control) throw new Error('Không tìm thấy tuỳ chọn ' + key + '.');
    if (control.checked !== enabled) control.click();
  };

  const tabNames = Object.freeze({
    theme: 'theme', appearance: 'theme', 'giao-dien': 'theme', giaodien: 'theme',
    feat: 'feat', utilities: 'feat', utility: 'feat', 'tien-ich': 'feat', tienich: 'feat',
    ocr: 'ocr', text: 'ocr', 'van-ban': 'ocr', vanban: 'ocr',
    license: 'license', tos: 'license', 'giay-phep': 'license', giayphep: 'license', disclaimer: 'license', 'mien-tru': 'license', mientru: 'license',
  });
  const presetNames = Object.freeze({
    '0': 0, discord: 0, 'discord-dark': 0, discorddark: 0,
    '1': 1, default: 1, 'mac-dinh': 1, macdinh: 1,
    '2': 2, dark: 2, indigo: 2, toi: 2,
    '3': 3, pink: 3, hong: 3,
    '4': 4, green: 4, rung: 4,
    '5': 5, sunset: 5, 'hoang-hon': 5, hoanghon: 5,
  });
  const modeNames = Object.freeze({
    dark: 'dark', toi: 'dark',
    light: 'light', sang: 'light',
    auto: 'auto', 'tu-dong': 'auto', tudong: 'auto',
  });
  const sizeNames = Object.freeze({
    '0': 0, compact: 0, gon: 0, small: 0,
    '1': 1, default: 1, 'mac-dinh': 1, macdinh: 1, reset: 1, normal: 1,
    '2': 2, wide: 2, rong: 2, large: 2,
  });

  const renderThemeHelp = () => {
    const presets = runAction('theme:getPresets') || [];
    const section = document.createElement('section');
    section.className = 'rc-command-theme-help';
    section.lang = 'vi';
    const h3 = document.createElement('h3');
    h3.textContent = 'Bảng màu';
    const hint = document.createElement('p');
    hint.textContent = 'Chọn để áp dụng, hoặc gõ lệnh bên dưới.';
    const choices = document.createElement('ul');
    choices.className = 'rc-command-theme-grid';
    ['discord', 'default', 'dark', 'pink', 'green', 'sunset'].forEach(key => {
      const preset = presets[presetNames[key]];
      if (!preset) return;
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'rc-command-theme-choice';
      button.setAttribute('aria-label', 'Áp dụng ' + preset.n + ' (theme ' + key + ')');
      const swatches = document.createElement('span');
      swatches.className = 'rc-command-theme-swatches';
      swatches.setAttribute('aria-hidden', 'true');
      ['primary', 'userBubble', 'botBubble', 'pageBg'].forEach(color => {
        const swatch = document.createElement('span');
        swatch.style.backgroundColor = preset.c[color];
        swatches.append(swatch);
      });
      const name = document.createElement('span');
      name.className = 'rc-command-theme-name';
      name.textContent = preset.n;
      const usage = document.createElement('code');
      usage.textContent = 'theme ' + key;
      button.append(swatches, name, usage);
      button.addEventListener('click', () => { execute('theme ' + key); input.focus({preventScroll: true}); });
      item.append(button);
      choices.append(item);
    });
    section.append(h3, hint, choices);
    return {content: section, message: 'Chọn một trong 6 bảng màu để áp dụng.'};
  };

  const HELP_GROUPS = Object.freeze([
    {id: 'ui', label: 'Giao diện & Bảng'},
    {id: 'tools', label: 'Công cụ'},
    {id: 'shell', label: 'Shell'},
  ]);
  const groupLabelById = new Map([
    ...HELP_GROUPS.map(g => [g.id, g.label]),
    ['power', 'Bí mật'],
  ]);

  const renderHelpList = () => {
    const card = document.createElement('section');
    card.className = 'rc-cmd-help-card';

    HELP_GROUPS.forEach(group => {
      const members = commandRegistry.filter(c => c.group === group.id && !c.secret);
      if (!members.length) return;
      const section = document.createElement('div');
      section.className = 'rc-cmd-help-group';
      const titleEl = document.createElement('h3');
      titleEl.className = 'rc-cmd-help-group-title';
      titleEl.textContent = group.label;
      section.append(titleEl);

      members.forEach(command => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'rc-cmd-help-item';
        btn.title = 'Điền lệnh: ' + command.usage;
        const head = document.createElement('span');
        head.className = 'rc-cmd-help-row';
        const nameEl = document.createElement('span');
        nameEl.className = 'rc-cmd-help-name';
        nameEl.textContent = command.name;
        head.append(nameEl);
        const argSig = command.usage.slice(command.name.length).trim();
        if (argSig) {
          const usageEl = document.createElement('span');
          usageEl.className = 'rc-cmd-help-usage';
          usageEl.textContent = argSig;
          head.append(usageEl);
        }
        const desc = document.createElement('span');
        desc.className = 'rc-cmd-help-desc';
        desc.textContent = command.description;
        btn.append(head, desc);
        btn.addEventListener('click', () => {
          input.value = command.name + (command.args?.length || command.name === 'echo' ? ' ' : '');
          input.focus({preventScroll: true});
          updateAssist(true);
        });
        section.append(btn);
      });
      card.append(section);
    });

    const footer = document.createElement('div');
    footer.className = 'rc-cmd-help-footer';
    const shortcuts = document.createElement('p');
    const scTokens = [
      ['Tab', ' gợi ý · '],
      ['→', ' nhận nhanh · '],
      ['↑↓', ' lịch sử · '],
      ['^L', ' xoá · '],
      ['^C', ' huỷ · '],
      ['^U', ' xoá dòng'],
    ];
    scTokens.forEach(([key, label]) => {
      const k = document.createElement('code');
      k.textContent = key;
      shortcuts.append(k, label);
    });
    const tip = document.createElement('p');
    const cChainAnd = document.createElement('code');
    cChainAnd.textContent = '&&';
    const cChainSemi = document.createElement('code');
    cChainSemi.textContent = ';';
    const cHelpCmd = document.createElement('code');
    cHelpCmd.textContent = 'help <lệnh>';
    const cHelpOcr = document.createElement('code');
    cHelpOcr.textContent = 'help ocr';
    const cHelpTheme = document.createElement('code');
    cHelpTheme.textContent = 'help theme';
    tip.append(cChainAnd, ' / ', cChainSemi, ' ghép lệnh · gõ ', cHelpCmd, ' (vd: ', cHelpOcr, ', ', cHelpTheme, ') để xem chi tiết.');
    footer.append(shortcuts, tip, buildTipNode());
    card.append(footer);

    return {content: card, message: 'Danh sách ' + commandRegistry.filter(c => !c.secret).length + ' lệnh có sẵn (gõ help <lệnh> để xem chi tiết).'};
  };

  const renderCommandHelp = target => {
    const card = document.createElement('section');
    card.className = 'rc-cmd-man';

    const head = document.createElement('div');
    head.className = 'rc-man-head';
    const nameEl = document.createElement('h3');
    nameEl.textContent = target.name;
    const tagEl = document.createElement('span');
    tagEl.className = 'rc-man-tag';
    tagEl.textContent = groupLabelById.get(target.group) || target.group;
    head.append(nameEl, tagEl);

    const descEl = document.createElement('p');
    descEl.className = 'rc-man-desc';
    descEl.textContent = target.description;

    const addRow = (labelText, valueNode) => {
      const row = document.createElement('div');
      row.className = 'rc-man-row';
      const label = document.createElement('span');
      label.className = 'rc-man-label';
      label.textContent = labelText;
      row.append(label, valueNode);
      card.append(row);
    };

    card.append(head, descEl);

    const usageCode = document.createElement('code');
    usageCode.className = 'rc-man-code';
    usageCode.textContent = target.usage;
    addRow('Cú pháp', usageCode);

    if (target.aliases?.length) {
      const wrap = document.createElement('div');
      wrap.className = 'rc-man-chips';
      target.aliases.forEach(alias => {
        const pill = document.createElement('span');
        pill.className = 'rc-man-chip is-static';
        pill.textContent = alias;
        wrap.append(pill);
      });
      addRow('Bí danh', wrap);
    }

    if (target.args?.length) {
      const wrap = document.createElement('div');
      wrap.className = 'rc-man-chips';
      target.args.forEach(arg => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'rc-man-chip';
        chip.textContent = arg;
        chip.addEventListener('click', () => {
          input.value = target.name + ' ' + arg;
          input.focus({preventScroll: true});
          updateAssist(false);
        });
        wrap.append(chip);
      });
      addRow('Tham số', wrap);
    }

    if (target.examples?.length) {
      const wrap = document.createElement('div');
      wrap.className = 'rc-man-chips';
      target.examples.forEach(example => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'rc-man-chip is-example';
        chip.textContent = example;
        chip.addEventListener('click', () => {
          input.value = example;
          input.focus({preventScroll: true});
          updateAssist(false);
        });
        wrap.append(chip);
      });
      addRow('Ví dụ', wrap);
    }

    return {content: card, message: target.name + ': ' + target.usage + ' — ' + target.description};
  };

  const renderStatusCard = () => {
    const card = document.createElement('section');
    card.className = 'rc-cmd-status-card';
    const head = document.createElement('div');
    head.className = 'rc-status-head';
    const userHost = document.createElement('span');
    userHost.textContent = 'rc@edunext';
    const meta = document.createElement('span');
    meta.textContent = getCwd() + ' · ' + (panel.offsetWidth || cfg.consoleWidth) + '×' + (panel.offsetHeight || cfg.consoleHeight);
    head.append(userHost, meta);

    const grid = document.createElement('div');
    grid.className = 'rc-status-grid';
    const rows = [
      ['tab', getCurrentTab(), ''],
      ['mode', cfg.imageThemeMode || 'dark', ''],
      ['source', cfg.sourceFirst ? 'on' : 'off', cfg.sourceFirst ? 'is-on' : 'is-off'],
      ['ocr', cfg.wip ? 'on' : 'off', cfg.wip ? 'is-on' : 'is-off'],
      ['enter', cfg.enterSend ? 'send' : 'newline', cfg.enterSend ? 'is-on' : 'is-off'],
      ['rainbow', rainbowState.on ? rainbowState.style + ' · ' + rainbowState.scope + ' · ' + rainbowState.speed + 's' : 'off', rainbowState.on ? 'is-on' : 'is-off'],
      ['blur', 'bg:' + (cfg.bgBlur || 0) + ' glass:' + (cfg.glass ? (cfg.glassBlur || 0) + 'px' : 'off') + (hasDeepBlurOverride() ? ' *' : ''), hasDeepBlurOverride() || cfg.bgBlur > 0 || cfg.glass ? 'is-on' : ''],
      ['history', commandHistory.length + ' entries', ''],
    ];
    rows.forEach(([k, v, cls]) => {
      const keyEl = document.createElement('span');
      keyEl.className = 'rc-status-key';
      keyEl.textContent = k;
      const valEl = document.createElement('span');
      valEl.className = 'rc-status-val' + (cls ? ' ' + cls : '');
      valEl.textContent = v;
      grid.append(keyEl, valEl);
    });

    const palette = document.createElement('div');
    palette.className = 'rc-status-palette';
    palette.setAttribute('aria-hidden', 'true');
    ['primary', 'userBubble', 'botBubble', 'pageBg'].forEach(colorKey => {
      const sw = document.createElement('span');
      sw.style.backgroundColor = cfg[colorKey] || '#334155';
      palette.append(sw);
    });

    card.append(head, grid, palette);
    return {content: card, message: 'Trạng thái: tab ' + getCurrentTab() + ', mode ' + (cfg.imageThemeMode || 'dark') + '.'};
  };

  const renderBlurStatusCard = () => {
    const card = document.createElement('section');
    card.className = 'rc-cmd-status-card';
    const head = document.createElement('div');
    head.className = 'rc-status-head';
    const titleEl = document.createElement('span');
    titleEl.textContent = 'blur · backdrop';
    const meta = document.createElement('span');
    meta.textContent = hasDeepBlurOverride() ? 'custom active' : 'default';
    head.append(titleEl, meta);

    const grid = document.createElement('div');
    grid.className = 'rc-status-grid';
    const rows = [
      ['bgBlur', (cfg.bgBlur || 0) + 'px', (cfg.bgBlur || 0) > 20 ? 'is-on' : ''],
      ['glass', cfg.glass ? 'on' : 'off', cfg.glass ? 'is-on' : 'is-off'],
      ['glassBlur', (cfg.glassBlur || 0) + 'px', ''],
      ['glassAlpha', (cfg.glassAlpha ?? 55) + '%', ''],
      ['sat', deepBlur.sat !== null ? deepBlur.sat + '%' : 'auto', deepBlur.sat !== null ? 'is-on' : ''],
      ['bright', deepBlur.bright !== null ? deepBlur.bright + '%' : 'auto', deepBlur.bright !== null ? 'is-on' : ''],
      ['contrast', deepBlur.contrast !== null ? deepBlur.contrast + '%' : 'auto', deepBlur.contrast !== null ? 'is-on' : ''],
      ['bubbles', deepBlur.bubbles > 0 ? deepBlur.bubbles + 'px' : 'off', deepBlur.bubbles > 0 ? 'is-on' : ''],
      ['page', deepBlur.page > 0 ? deepBlur.page + 'px' : 'off', deepBlur.page > 0 ? 'is-on' : ''],
    ];
    rows.forEach(([k, v, cls]) => {
      const keyEl = document.createElement('span');
      keyEl.className = 'rc-status-key';
      keyEl.textContent = k;
      const valEl = document.createElement('span');
      valEl.className = 'rc-status-val' + (cls ? ' ' + cls : '');
      valEl.textContent = v;
      grid.append(keyEl, valEl);
    });
    card.append(head, grid);
    return {content: card, message: 'Trạng thái blur: bg ' + (cfg.bgBlur || 0) + 'px, glass ' + (cfg.glass ? 'on' : 'off') + '.'};
  };

  const renderRainbowStatusCard = () => {
    const card = document.createElement('section');
    card.className = 'rc-cmd-status-card';
    const head = document.createElement('div');
    head.className = 'rc-status-head';
    const titleEl = document.createElement('span');
    titleEl.textContent = 'rainbow';
    const meta = document.createElement('span');
    meta.textContent = rainbowState.on ? 'running' : 'stopped';
    head.append(titleEl, meta);

    const grid = document.createElement('div');
    grid.className = 'rc-status-grid';
    [
      ['state', rainbowState.on ? 'on' : 'off', rainbowState.on ? 'is-on' : 'is-off'],
      ['style', rainbowState.style, ''],
      ['speed', rainbowState.speed + 's', ''],
      ['scope', rainbowState.scope, ''],
    ].forEach(([k, v, cls]) => {
      const keyEl = document.createElement('span');
      keyEl.className = 'rc-status-key';
      keyEl.textContent = k;
      const valEl = document.createElement('span');
      valEl.className = 'rc-status-val' + (cls ? ' ' + cls : '');
      valEl.textContent = v;
      grid.append(keyEl, valEl);
    });

    const preview = document.createElement('div');
    preview.className = 'rc-rainbow-preview';
    preview.setAttribute('aria-hidden', 'true');
    preview.style.backgroundImage = 'linear-gradient(135deg,' + doubleStops(RAINBOW_STYLES[rainbowState.style] || RAINBOW_STYLES.rgb) + ')';
    card.append(head, grid, preview);
    return {content: card, message: 'Rainbow: ' + (rainbowState.on ? 'on' : 'off') + ' (' + rainbowState.style + ', ' + rainbowState.scope + ', ' + rainbowState.speed + 's).'};
  };

  const runPanic = stealth => {
    const stopBtn = root.querySelector('#rc-music-stop');
    if (stopBtn) stopBtn.click();
    const musicPanel = root.querySelector('#rc-music-settings');
    if (musicPanel && (!musicPanel.hidden || musicPanel.matches(':popover-open'))) {
      root.querySelector('#rc-music-settings .music-heading button')?.click();
    }
    const aiRoot = document.querySelector('.rc-answer-host')?.shadowRoot;
    if (aiRoot) {
      const aiPanel = aiRoot.querySelector('#ai-panel');
      const aiOpen = aiPanel && (!aiPanel.hidden || aiPanel.matches(':popover-open'));
      if (aiOpen) {
        const aiClose = aiRoot.querySelector('#ai-close');
        const aiToggle = aiRoot.querySelector('#ai-toggle');
        if (aiClose) aiClose.click();
        else if (aiToggle) aiToggle.click();
      }
    }
    rainbowState.on = false;
    resetDeepBlur();
    syncRainbowChrome();
    runAction('theme:apply');
    closeCommand(false);
    togglePanel(false);
    if (stealth) {
      const dock = root.querySelector('.dock');
      if (dock) dock.hidden = true;
    }
    return {message: stealth ? 'Panic stealth: đã ẩn toàn bộ UI. Nhấn Alt+K hoặc Alt+C để mở lại.' : 'Panic: đã đóng toàn bộ bảng và tắt hiệu ứng.', silent: true};
  };

  const renderLsGrid = () => {
    const grid = document.createElement('div');
    grid.className = 'rc-cmd-ls-grid';
    const utilNames = new Set(['clear', 'close', 'history', 'help', 'ls', 'status', 'whoami', 'echo', 'tip']);
    const visibleCommands = commandRegistry.filter(c => !c.secret);
    visibleCommands.forEach(command => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'rc-cmd-ls-item' + (utilNames.has(command.name) ? ' is-util' : '');
      item.textContent = command.name;
      item.title = command.usage + ' — ' + command.description;
      item.addEventListener('click', () => {
        input.value = command.name + (command.args?.length || command.name === 'echo' ? ' ' : '');
        input.focus({preventScroll: true});
        updateAssist(true);
      });
      grid.append(item);
    });
    return {content: grid, message: visibleCommands.map(c => c.name).join('  ')};
  };

  const commandRegistry = Object.freeze([
    {name: 'help', group: 'shell', aliases: ['?', 'tro-giup', 'trogip'], args: ['theme', 'palette', 'tab', 'ocr', 'source', 'mode', 'size', 'status', 'ls', 'history', 'settings', 'assistant', 'music', 'updates', 'echo', 'whoami', 'tip', 'clear', 'close'], usage: 'help [lệnh]', description: 'Xem danh sách lệnh hoặc hướng dẫn chi tiết một lệnh.', examples: ['help', 'help ocr', 'help theme'], run: args => { const target = commandByName.get(normalize(args[0] || '')); if (args.length && target?.name === 'theme') return renderThemeHelp(); if (args.length && target) return renderCommandHelp(target); if (args.length) throw new Error('Không có lệnh “' + args[0] + '”. Gõ help để xem danh sách.'); return renderHelpList(); }},
    {name: 'status', group: 'shell', aliases: ['info', 'neofetch', 'stat'], args: [], usage: 'status', description: 'Hiển thị cấu hình hiện tại và bảng màu.', examples: ['status', 'info'], run: args => { if (args.length) throw new Error('Dùng: status.'); return renderStatusCard(); }},
    {name: 'ls', group: 'shell', aliases: ['commands', 'list'], args: [], usage: 'ls', description: 'Liệt kê nhanh các lệnh dạng lưới.', examples: ['ls'], run: args => { if (args.length) throw new Error('Dùng: ls.'); return renderLsGrid(); }},
    {name: 'tab', group: 'ui', aliases: ['section'], args: ['appearance', 'utilities', 'text', 'tos', 'license', 'theme', 'feat', 'ocr'], usage: 'tab appearance|utilities|text|license', description: 'Chuyển sang một nhóm cài đặt.', examples: ['tab appearance', 'tab text', 'tab license'], run: args => { const tab = tabNames[normalize(args.join('-')).replace(/\s+/g, '-')]; if (!tab) throw new Error('Tab không hợp lệ. Dùng appearance, utilities, text hoặc license.'); setTab(tab); syncCwd(); return 'Đã chuyển sang tab ' + tab + '.'; }},
    {name: 'theme', group: 'ui', aliases: ['preset', 'palette'], args: ['discord', 'default', 'dark', 'pink', 'green', 'sunset'], usage: 'theme discord|default|dark|pink|green|sunset', description: 'Áp dụng một bảng màu nhanh.', examples: ['theme discord', 'theme pink'], run: args => { const key = normalize(args.join('-')).replace(/\s+/g, '-'); const index = presetNames[key]; if (index === undefined) throw new Error('Bảng màu không hợp lệ. Dùng help theme để xem lựa chọn.'); clickExisting('[data-pre="' + index + '"]', 'Không tìm thấy bảng màu.'); return 'Đã áp dụng bảng màu ' + key + '.'; }},
    {name: 'mode', group: 'ui', aliases: ['theme-mode', 'che-do', 'chedo'], args: ['dark', 'light', 'auto'], usage: 'mode dark|light|auto', description: 'Đổi chế độ màu sáng, tối hoặc tự động.', examples: ['mode dark', 'mode auto'], run: args => { const key = normalize(args.join('-')).replace(/\s+/g, '-'); const mode = modeNames[key]; if (!mode) throw new Error('Chế độ không hợp lệ. Dùng dark, light hoặc auto.'); clickExisting('[data-theme-mode="' + mode + '"]', 'Không tìm thấy nút chế độ màu.'); return 'Đã chuyển chế độ màu sang ' + mode + '.'; }},
    {name: 'size', group: 'ui', aliases: ['resize', 'kich-thuoc', 'kichthuoc'], args: ['compact', 'default', 'wide'], usage: 'size compact|default|wide', description: 'Đổi nhanh kích thước bảng cài đặt.', examples: ['size compact', 'size wide'], run: args => { const key = normalize(args.join('-')).replace(/\s+/g, '-'); const index = sizeNames[key]; if (index === undefined) throw new Error('Kích thước không hợp lệ. Dùng compact, default hoặc wide.'); clickExisting('[data-size-preset="' + index + '"]', 'Không tìm thấy preset kích thước.'); return 'Đã đổi kích thước sang ' + (index === 0 ? 'compact' : index === 1 ? 'default' : 'wide') + '.'; }},
    {name: 'ocr', group: 'tools', aliases: [], args: ['on', 'off', 'scan', 'reset'], usage: 'ocr on|off|scan|reset', description: 'Bật, tắt, quét lại hoặc đặt lại OCR.', examples: ['ocr scan', 'ocr off'], run: args => { if (args.length !== 1) throw new Error('Dùng: ocr on, ocr off, ocr scan hoặc ocr reset.'); const action = normalize(args[0] || ''); if (action === 'on' || action === 'bat') { setToggle('wip', true); return 'Đã bật OCR tự động.'; } if (action === 'off' || action === 'tat') { setToggle('wip', false); return 'Đã tắt OCR tự động.'; } if (action === 'scan' || action === 'quet') { const pill = root.querySelector('#pill'); if (!pill) throw new Error('Không tìm thấy nút OCR.'); pill.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true})); return 'Đã quét ảnh mới nhất.'; } if (action === 'reset' || action === 'dat-lai' || action === 'datlai') { clickExisting('#rc-ocr-reset'); return 'Đã gửi yêu cầu đặt lại OCR.'; } throw new Error('Dùng: ocr on, ocr off, ocr scan hoặc ocr reset.'); }},
    {name: 'source', group: 'tools', aliases: ['source-first', 'nguon'], args: ['on', 'off'], usage: 'source on|off', description: 'Bật hoặc tắt ưu tiên văn bản gốc.', examples: ['source on', 'source off'], run: args => { if (args.length !== 1) throw new Error('Dùng: source on hoặc source off.'); const action = normalize(args[0] || ''); if (action === 'on' || action === 'bat') { setToggle('sourceFirst', true); return 'Đã bật văn bản gốc.'; } if (action === 'off' || action === 'tat') { setToggle('sourceFirst', false); return 'Đã tắt văn bản gốc.'; } throw new Error('Dùng: source on hoặc source off.'); }},
    {name: 'settings', group: 'ui', aliases: ['console', 'cai-dat', 'caidat'], args: [], usage: 'settings', description: 'Mở bảng cài đặt Ultimate RC.', examples: ['settings'], run: args => { if (args.length) throw new Error('Dùng: settings.'); togglePanel(true); return 'Đã mở bảng cài đặt.'; }},
    {name: 'assistant', group: 'tools', aliases: ['ai'], args: [], usage: 'assistant', description: 'Mở bảng trợ lý AI.', examples: ['assistant', 'ai'], run: args => { if (args.length) throw new Error('Dùng: assistant.'); togglePanel(true); const control = document.querySelector('.rc-answer-host')?.shadowRoot?.querySelector('#ai-toggle'); if (!control) throw new Error('Trợ lý AI chưa sẵn sàng.'); if (control.getAttribute('aria-expanded') !== 'true') control.click(); return {message: 'Đã mở bảng trợ lý AI.'}; }},
    {name: 'music', group: 'tools', aliases: ['nhac'], args: [], usage: 'music', description: 'Mở bảng nhạc.', examples: ['music'], run: args => { if (args.length) throw new Error('Dùng: music.'); togglePanel(true); runAction('music:open'); return {message: 'Đã mở bảng nhạc.'}; }},
    {name: 'updates', group: 'tools', aliases: ['update', 'cap-nhat', 'capnhat'], args: [], usage: 'updates', description: 'Mở kiểm tra cập nhật.', examples: ['updates'], run: args => { if (args.length) throw new Error('Dùng: updates.'); runAction('updates:open'); return 'Đang mở kiểm tra cập nhật.'; }},
    {name: 'history', group: 'shell', aliases: ['lich-su', 'lichsu'], args: [], usage: 'history', description: 'Hiện các lệnh gần đây trong phiên này.', examples: ['history'], run: args => { if (args.length) throw new Error('Dùng: history.'); return commandHistory.length > 1 ? commandHistory.slice(1).map((value, index) => (index + 1) + '. ' + value).join('\n') : 'Chưa có lệnh trước đó.'; }},
    {name: 'echo', group: 'shell', aliases: [], args: [], usage: 'echo <text>', description: 'In văn bản ra terminal.', examples: ['echo hello rc-sh'], run: args => args.join(' ') },
    {name: 'whoami', group: 'shell', aliases: ['id'], args: [], usage: 'whoami', description: 'Hiển thị phiên và trang hiện tại.', examples: ['whoami'], run: args => { if (args.length) throw new Error('Dùng: whoami.'); return 'rc@' + (location.hostname || 'edunext') + ' (' + getCwd() + ')'; }},
    {name: 'tip', group: 'shell', aliases: ['tips', 'meo'], args: [], usage: 'tip', description: 'Hiển thị một mẹo ngẫu nhiên.', examples: ['tip'], run: args => { if (args.length) throw new Error('Dùng: tip.'); const node = buildTipNode(); return {content: node, message: node.textContent}; }},
    {name: 'clear', group: 'shell', aliases: ['cls', 'xoa'], args: [], usage: 'clear', description: 'Xoá lịch sử hiển thị của bảng lệnh.', examples: ['clear', 'cls'], run: args => { if (args.length) throw new Error('Dùng: clear.'); transcript.replaceChildren(); return {message: 'Đã xoá lịch sử hiển thị.', silent: true}; }},
    {name: 'close', group: 'shell', aliases: ['esc', 'dong', 'exit', 'quit'], args: [], usage: 'close', description: 'Đóng bảng lệnh.', examples: ['close', 'exit'], run: args => { if (args.length) throw new Error('Dùng: close.'); return {message: 'Đã đóng bảng lệnh.', close: true}; }},
    {name: 'panic', secret: true, group: 'power', aliases: ['killall', 'kill', 'stealth', 'nuke'], args: ['--stealth'], usage: 'panic [--stealth]', description: 'Đóng khẩn cấp mọi bảng, dừng nhạc và tắt rainbow/blur.', examples: ['panic', 'panic --stealth'], run: args => { if (args.length > 1) throw new Error('Dùng: panic [--stealth].'); const flag = normalize(args[0] || ''); if (flag && flag !== '--stealth' && flag !== 'stealth' && flag !== '--hard') throw new Error('Cờ không hợp lệ. Dùng: panic hoặc panic --stealth.'); return runPanic(Boolean(flag)); }},
    {name: 'blur', secret: true, group: 'power', aliases: ['glass', 'backdrop'], args: ['status', 'preset', 'bg', 'glass', 'sat', 'bright', 'contrast', 'bubbles', 'page', 'off'], usage: 'blur status|preset|bg|glass|sat|bright|contrast|bubbles|page|off', description: 'Tuỳ chỉnh sâu độ mờ, bão hoà, tương phản và kính mờ.', examples: ['blur preset vapor', 'blur bg 45', 'blur off'], run: args => {
      if (!args.length) return renderBlurStatusCard();
      const sub = normalize(args[0]);
      if (sub === 'status') return renderBlurStatusCard();
      if (sub === 'off' || sub === 'reset') {
        resetDeepBlur();
        cfg.bgBlur = 0;
        cfg.glass = false;
        syncInputValue('bgBlur', 0);
        syncInputValue('glass', false);
        save();
        runAction('theme:apply');
        return 'Đã tắt deep blur và đặt lại kính mờ.';
      }
      if (sub === 'preset') {
        const name = normalize(args[1] || '');
        if (name === 'off' || name === 'reset') {
          resetDeepBlur();
          cfg.bgBlur = 0;
          cfg.glass = false;
          syncInputValue('bgBlur', 0);
          syncInputValue('glass', false);
          save();
          runAction('theme:apply');
          return 'Đã tắt preset blur.';
        }
        const preset = BLUR_PRESETS[name];
        if (!preset) throw new Error('Preset không hợp lệ. Dùng: frost, vapor, crystal, obsidian hoặc off.');
        cfg.bgBlur = preset.bgBlur;
        cfg.glass = preset.glass;
        cfg.glassBlur = preset.glassBlur;
        cfg.glassAlpha = preset.glassAlpha;
        deepBlur.sat = preset.sat;
        deepBlur.bright = preset.bright;
        deepBlur.contrast = preset.contrast;
        deepBlur.bubbles = preset.bubbles;
        deepBlur.page = preset.page;
        syncInputValue('bgBlur', cfg.bgBlur);
        syncInputValue('glass', cfg.glass);
        syncInputValue('glassBlur', cfg.glassBlur);
        syncInputValue('glassAlpha', cfg.glassAlpha);
        save();
        runAction('theme:apply');
        return 'Đã áp dụng blur preset ' + name + '.';
      }
      if (sub === 'bg') {
        if (args.length !== 2) throw new Error('Dùng: blur bg <0..80>.');
        cfg.bgBlur = clampNum(args[1], 0, 80, 'bgBlur');
        syncInputValue('bgBlur', cfg.bgBlur);
        save();
        runAction('theme:apply');
        return 'Đã đặt bgBlur = ' + cfg.bgBlur + 'px.';
      }
      if (sub === 'glass') {
        if (args.length < 2 || args.length > 3) throw new Error('Dùng: blur glass <0..80> [alpha 5..98].');
        cfg.glass = true;
        cfg.glassBlur = clampNum(args[1], 0, 80, 'glassBlur');
        if (args.length === 3) cfg.glassAlpha = clampNum(args[2], 5, 98, 'glassAlpha');
        syncInputValue('glass', true);
        syncInputValue('glassBlur', cfg.glassBlur);
        if (args.length === 3) syncInputValue('glassAlpha', cfg.glassAlpha);
        save();
        runAction('theme:apply');
        return 'Đã đặt glass = ' + cfg.glassBlur + 'px (alpha ' + cfg.glassAlpha + '%).';
      }
      if (sub === 'sat') {
        if (args.length !== 2) throw new Error('Dùng: blur sat <0..300>.');
        deepBlur.sat = clampNum(args[1], 0, 300, 'sat');
        runAction('theme:apply');
        return 'Đã đặt saturate = ' + deepBlur.sat + '%.';
      }
      if (sub === 'bright') {
        if (args.length !== 2) throw new Error('Dùng: blur bright <30..200>.');
        deepBlur.bright = clampNum(args[1], 30, 200, 'bright');
        runAction('theme:apply');
        return 'Đã đặt brightness = ' + deepBlur.bright + '%.';
      }
      if (sub === 'contrast') {
        if (args.length !== 2) throw new Error('Dùng: blur contrast <50..200>.');
        deepBlur.contrast = clampNum(args[1], 50, 200, 'contrast');
        runAction('theme:apply');
        return 'Đã đặt contrast = ' + deepBlur.contrast + '%.';
      }
      if (sub === 'bubbles') {
        if (args.length !== 2) throw new Error('Dùng: blur bubbles <0..40>.');
        deepBlur.bubbles = clampNum(args[1], 0, 40, 'bubbles');
        runAction('theme:apply');
        return 'Đã đặt bubble blur = ' + deepBlur.bubbles + 'px.';
      }
      if (sub === 'page') {
        if (args.length !== 2) throw new Error('Dùng: blur page <0..40>.');
        deepBlur.page = clampNum(args[1], 0, 40, 'page');
        runAction('theme:apply');
        return 'Đã đặt page blur = ' + deepBlur.page + 'px.';
      }
      throw new Error('Tham số không hợp lệ. Gõ help blur để xem cú pháp.');
    }},
    {name: 'rainbow', secret: true, group: 'power', aliases: ['rgb', 'prism', 'rave'], args: ['on', 'off', 'status', 'style', 'speed', 'scope', 'rgb', 'neon', 'pastel', 'cyber', 'aurora', 'accent', 'full', 'hyper'], usage: 'rainbow [on|off|status|style|speed|scope]', description: 'Bật theme gradient cầu vồng chuyển động.', examples: ['rainbow neon', 'rainbow scope full', 'rainbow off'], run: args => {
      if (!args.length) {
        rainbowState.on = !rainbowState.on;
        syncRainbowChrome();
        runAction('theme:apply');
        return rainbowState.on ? 'Đã bật rainbow (' + rainbowState.style + ', ' + rainbowState.scope + ', ' + rainbowState.speed + 's).' : 'Đã tắt rainbow.';
      }
      const sub = normalize(args[0]);
      if (sub === 'status') return renderRainbowStatusCard();
      if (sub === 'on' || sub === 'bat') {
        rainbowState.on = true;
        syncRainbowChrome();
        runAction('theme:apply');
        return 'Đã bật rainbow (' + rainbowState.style + ', ' + rainbowState.scope + ', ' + rainbowState.speed + 's).';
      }
      if (sub === 'off' || sub === 'tat') {
        rainbowState.on = false;
        syncRainbowChrome();
        runAction('theme:apply');
        return 'Đã tắt rainbow.';
      }
      if (sub === 'style') {
        const styleName = normalize(args[1] || '');
        if (!RAINBOW_STYLES[styleName]) throw new Error('Style không hợp lệ. Dùng: rgb, neon, pastel, cyber hoặc aurora.');
        rainbowState.style = styleName;
        rainbowState.on = true;
        syncRainbowChrome();
        runAction('theme:apply');
        return 'Đã bật rainbow style ' + styleName + '.';
      }
      if (RAINBOW_STYLES[sub]) {
        rainbowState.style = sub;
        rainbowState.on = true;
        syncRainbowChrome();
        runAction('theme:apply');
        return 'Đã bật rainbow style ' + sub + '.';
      }
      if (sub === 'speed') {
        if (args.length !== 2) throw new Error('Dùng: rainbow speed <0.2..15>.');
        const speedNum = Number(args[1]);
        if (!Number.isFinite(speedNum) || speedNum < 0.2 || speedNum > 15) {
          throw new Error('speed phải nằm trong khoảng 0.2–15.');
        }
        rainbowState.speed = Math.round(speedNum * 10) / 10;
        rainbowState.on = true;
        syncRainbowChrome();
        runAction('theme:apply');
        return 'Đã đặt tốc độ rainbow = ' + rainbowState.speed + 's.';
      }
      if (sub === 'scope') {
        const scopeName = normalize(args[1] || '');
        if (!['accent', 'full', 'hyper'].includes(scopeName)) throw new Error('Scope không hợp lệ. Dùng: accent, full hoặc hyper.');
        rainbowState.scope = scopeName;
        rainbowState.on = true;
        syncRainbowChrome();
        runAction('theme:apply');
        return 'Đã đặt phạm vi rainbow = ' + scopeName + '.';
      }
      if (['accent', 'full', 'hyper'].includes(sub)) {
        rainbowState.scope = sub;
        rainbowState.on = true;
        syncRainbowChrome();
        runAction('theme:apply');
        return 'Đã đặt phạm vi rainbow = ' + sub + '.';
      }
      throw new Error('Tham số không hợp lệ. Gõ help rainbow để xem cú pháp.');
    }},
  ]);

  const commandByName = new Map();
  commandRegistry.forEach(command => [command.name, ...command.aliases].forEach(alias => commandByName.set(normalize(alias), command)));

  // Autocomplete & ghost text
  const computeCompletions = raw => {
    const value = String(raw || '');
    const leadingTrimmed = value.trimStart();
    if (!leadingTrimmed) {
      return {matches: [], ghostSuffix: '', mode: 'none'};
    }
    const endsWithSpace = /\s$/.test(value);
    const tokens = leadingTrimmed.split(/\s+/);
    if (tokens.length === 1 && !endsWithSpace) {
      const term = normalize(tokens[0]);
      const matches = commandRegistry
        .filter(cmd => !cmd.secret && [cmd.name, ...cmd.aliases].some(alias => normalize(alias).startsWith(term)))
        .slice(0, 6)
        .map(cmd => ({
          insert: cmd.name + (cmd.args?.length ? ' ' : ''),
          label: cmd.name,
          desc: cmd.description,
          plain: cmd.name,
        }));
      const top = matches.find(m => m.plain.toLowerCase().startsWith(tokens[0].toLowerCase()));
      const ghostSuffix = top && top.plain.length > tokens[0].length ? top.plain.slice(tokens[0].length) : '';
      return {matches, ghostSuffix, mode: 'cmd'};
    }
    const cmd = commandByName.get(normalize(tokens[0]));
    if (!cmd || !cmd.args?.length) {
      return {matches: [], ghostSuffix: '', mode: 'arg'};
    }
    const argPrefixRaw = endsWithSpace ? '' : tokens[tokens.length - 1];
    const argTerm = normalize(argPrefixRaw);
    const prefixBeforeArg = endsWithSpace ? value : value.slice(0, value.length - argPrefixRaw.length);
    const matches = cmd.args
      .filter(arg => !argTerm || normalize(arg).startsWith(argTerm))
      .slice(0, 6)
      .map(arg => ({
        insert: prefixBeforeArg + arg,
        label: cmd.name + ' ' + arg,
        desc: 'tham số',
        plain: arg,
      }));
    const top = matches.find(m => m.plain.toLowerCase().startsWith(argPrefixRaw.toLowerCase()));
    const ghostSuffix = argPrefixRaw && top && top.plain.length > argPrefixRaw.length ? top.plain.slice(argPrefixRaw.length) : '';
    return {matches, ghostSuffix, mode: 'arg'};
  };

  const renderSuggestions = (showDock = false) => {
    suggestions.replaceChildren();
    if (!showDock || !currentMatches.length) {
      suggestions.hidden = true;
      return;
    }
    currentMatches.forEach((match, index) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'rc-command-suggestion' + (index === activeSuggestion ? ' is-active' : '');
      const usage = document.createElement('code');
      usage.textContent = match.label;
      const desc = document.createElement('span');
      desc.textContent = match.desc;
      button.append(usage, desc);
      button.addEventListener('click', () => {
        input.value = match.insert;
        input.focus({preventScroll: true});
        updateAssist(match.insert.endsWith(' '));
      });
      item.append(button);
      suggestions.append(item);
    });
    suggestions.hidden = false;
  };

  const updateAssist = (showDock = false) => {
    const {matches, ghostSuffix: suffix} = computeCompletions(input.value);
    currentMatches = matches;
    activeSuggestion = -1;
    currentGhostSuffix = suffix;
    ghostPrefix.textContent = input.value;
    ghostSuffix.textContent = suffix;
    renderSuggestions(showDock && matches.length > 0);
  };

  const clearAssist = () => {
    currentMatches = [];
    activeSuggestion = -1;
    currentGhostSuffix = '';
    ghostPrefix.textContent = '';
    ghostSuffix.textContent = '';
    suggestions.replaceChildren();
    suggestions.hidden = true;
  };

  // Split chained commands on `;` or `&&`
  const parseChain = raw => {
    const segments = [];
    let current = '';
    let opBefore = null;
    for (let i = 0; i < raw.length; i++) {
      if (raw[i] === '&' && raw[i + 1] === '&') {
        const cmd = current.trim();
        if (cmd) segments.push({cmd, opBefore});
        current = '';
        opBefore = '&&';
        i++;
      } else if (raw[i] === ';') {
        const cmd = current.trim();
        if (cmd) segments.push({cmd, opBefore});
        current = '';
        opBefore = ';';
      } else {
        current += raw[i];
      }
    }
    const tail = current.trim();
    if (tail) segments.push({cmd: tail, opBefore});
    return segments;
  };

  const executeSingle = segment => {
    const trimmed = String(segment || '').trim();
    if (!trimmed) return {ok: true, close: false};
    appendEcho(trimmed);
    const parts = trimmed.split(/\s+/);
    const command = commandByName.get(normalize(parts[0]));
    if (!command) {
      const message = 'Không nhận ra lệnh “' + parts[0] + '”. Gõ help để xem danh sách.';
      appendLine('error', message);
      status.textContent = message;
      setExitCode(127);
      return {ok: false, close: false};
    }
    try {
      const result = command.run(parts.slice(1));
      const message = typeof result === 'string' ? result : result?.message || 'Đã chạy lệnh.';
      if (result?.content instanceof Node) appendLine('output', result.content);
      else if (message && !result?.silent) appendLine('output', message);
      status.textContent = message;
      setExitCode(0);
      syncCwd();
      if (result?.close) {
        closeCommand();
        return {ok: true, close: true};
      }
      return {ok: true, close: false};
    } catch (error) {
      const message = error?.message || String(error);
      appendLine('error', message);
      status.textContent = message;
      setExitCode(1);
      return {ok: false, close: false};
    }
  };

  const execute = raw => {
    const trimmed = String(raw || '').trim();
    if (!trimmed) { status.textContent = 'Nhập lệnh hoặc gõ help.'; return; }
    commandHistory = [trimmed, ...commandHistory.filter(item => item !== trimmed)].slice(0, 25);
    historyIndex = -1;
    historyDraft = '';
    const segments = parseChain(trimmed);
    let lastOk = true;
    for (const seg of segments) {
      if (seg.opBefore === '&&' && !lastOk) break;
      executedCount++;
      syncCmdCount();
      const outcome = executeSingle(seg.cmd);
      lastOk = outcome.ok;
      if (outcome.close) break;
    }
  };

  const restoreDock = () => {
    const dock = root.querySelector('.dock');
    if (dock && dock.hidden) dock.hidden = false;
  };

  const openCommand = () => {
    restoreDock();
    if (!panel.classList.contains('open')) togglePanel(true);
    commandPanel.hidden = false;
    const bannerTip = transcript.querySelector('.rc-command-banner .rc-cmd-tip');
    if (bannerTip) bannerTip.replaceWith(buildTipNode());
    syncCwd();
    positionCommand();
    if (!commandPanel.matches(':popover-open')) commandPanel.showPopover();
    commandToggle.setAttribute('aria-expanded', 'true');
    updateAssist(false);
    input.focus({preventScroll: true});
    input.select();
  };

  commandToggle.addEventListener('click', () => (commandPanel.matches(':popover-open') ? closeCommand() : openCommand()));
  close.addEventListener('click', () => closeCommand());

  // Click empty area of transcript to focus prompt (preserve text selection & buttons).
  transcript.addEventListener('click', event => {
    if (event.target.closest('button, a, input, select')) return;
    const sel = window.getSelection?.();
    if (sel && String(sel).trim().length > 0) return;
    input.focus({preventScroll: true});
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    const value = input.value;
    input.value = '';
    clearAssist();
    execute(value);
  });

  input.addEventListener('input', () => {
    historyIndex = -1;
    updateAssist(Boolean(input.value.trim()));
  });

  input.addEventListener('keydown', event => {
    if (event.key === 'Tab') {
      event.preventDefault();
      if (!input.value.trim()) {
        currentMatches = commandRegistry.slice(0, 6).map(cmd => ({
          insert: cmd.name + (cmd.args?.length ? ' ' : ''),
          label: cmd.name,
          desc: cmd.description,
          plain: cmd.name,
        }));
      } else if (!currentMatches.length) {
        const result = computeCompletions(input.value);
        currentMatches = result.matches;
      }
      if (!currentMatches.length) return;
      if (currentMatches.length === 1) {
        input.value = currentMatches[0].insert;
        updateAssist(currentMatches[0].insert.endsWith(' '));
        return;
      }
      const delta = event.shiftKey ? -1 : 1;
      activeSuggestion = activeSuggestion < 0
        ? (event.shiftKey ? currentMatches.length - 1 : 0)
        : (activeSuggestion + delta + currentMatches.length) % currentMatches.length;
      const chosen = currentMatches[activeSuggestion];
      input.value = chosen.insert;
      ghostPrefix.textContent = input.value;
      ghostSuffix.textContent = '';
      currentGhostSuffix = '';
      renderSuggestions(true);
      return;
    }

    if (event.key === 'ArrowRight' && currentGhostSuffix && input.selectionStart === input.value.length && input.selectionEnd === input.value.length) {
      event.preventDefault();
      input.value += currentGhostSuffix;
      updateAssist(true);
      return;
    }

    if (event.ctrlKey && !event.altKey && !event.metaKey) {
      const lower = event.key.toLowerCase();
      if (lower === 'l') {
        event.preventDefault();
        transcript.replaceChildren();
        setExitCode(0);
        status.textContent = 'Đã xoá lịch sử hiển thị.';
        return;
      }
      if (lower === 'c' && input.selectionStart === input.selectionEnd) {
        event.preventDefault();
        appendEcho(input.value, true);
        input.value = '';
        historyIndex = -1;
        historyDraft = '';
        clearAssist();
        setExitCode(130);
        status.textContent = 'Đã huỷ lệnh (^C).';
        return;
      }
      if (lower === 'u') {
        event.preventDefault();
        const pos = input.selectionStart ?? input.value.length;
        input.value = input.value.slice(pos);
        input.setSelectionRange(0, 0);
        updateAssist(Boolean(input.value.trim()));
        return;
      }
    }

    if (event.key === 'ArrowUp' && commandHistory.length) {
      event.preventDefault();
      if (historyIndex === -1) historyDraft = input.value;
      historyIndex = Math.min(commandHistory.length - 1, historyIndex + 1);
      input.value = commandHistory[historyIndex];
      updateAssist(false);
    } else if (event.key === 'ArrowDown' && historyIndex >= 0) {
      event.preventDefault();
      historyIndex--;
      input.value = historyIndex >= 0 ? commandHistory[historyIndex] : historyDraft;
      updateAssist(false);
    }
  });

  window.addEventListener('keydown', event => {
    if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyK') {
      event.preventDefault();
      if (commandPanel.matches(':popover-open')) closeCommand();
      else openCommand();
    } else if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyC') {
      restoreDock();
    } else if (event.key === 'Escape' && commandPanel.matches(':popover-open')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      closeCommand();
    }
  }, true);

  const tablist = root.querySelector('.tabs');
  if (tablist) {
    new MutationObserver(syncCwd).observe(tablist, {subtree: true, attributes: true, attributeFilter: ['aria-selected']});
  }
  new ResizeObserver(positionCommand).observe(panel);
  panel.addEventListener('animationend', positionCommand);
  panel.addEventListener('transitionend', positionCommand);
  new MutationObserver(positionCommand).observe(panel, {attributes: true, attributeFilter: ['class', 'style']});
  window.addEventListener('resize', positionCommand);
  syncCwd();
  positionCommand();
}

return { mountCommandUI };
})();

// --- src/features/license/index.js ---
const __m13 = (() => {
// Isolated Vietnamese ToS, disclaimer & GPL-3.0 license tab for the main settings console.
const HUB_VER = "5.0.0";

function mountLicenseUI({appendSectionHtml}) {
  appendSectionHtml('license', `
<h4>Không phải công cụ gian lận</h4>
<p class="rc-license-text"><strong>Ultimate RC tools không phải là công cụ gian lận</strong> và không được thiết kế để hỗ trợ, khuyến khích hay tiếp tay cho bất kỳ hành vi gian lận học tập, thi cử nào.</p>

<h4>Mục đích sử dụng</h4>
<ul class="rc-license-list">
  <li><strong>Kiểm tra bảo mật (Security check):</strong> Hỗ trợ kiểm tra, quan sát và đánh giá kỹ thuật phía trình duyệt.</li>
  <li><strong>Nâng cao UI/UX &amp; sự tiện lợi:</strong> Cải thiện trải nghiệm đọc, tương tác, bố cục và thao tác nhanh gọn hơn.</li>
  <li><strong>Cá nhân hóa (Personalization):</strong> Tùy biến bảng màu, chế độ sáng/tối, hình nền, phông chữ, kích thước bảng và tiện ích theo sở thích cá nhân.</li>
</ul>

<h4>Miễn trừ trách nhiệm</h4>
<div class="rc-license-warn" role="note">
  <strong>Nhà phát triển (dev) hoàn toàn không chịu trách nhiệm</strong> đối với mọi hành động người dùng đã làm, đang làm hoặc sẽ làm khi sử dụng tiện ích này. Nếu có bất kỳ sự cố hay hậu quả nào xảy ra (như người dùng tự ý gian lận, vi phạm quy chế và bị xử phạt, cảnh cáo, đình chỉ, khóa tài khoản hoặc các hình thức kỷ luật khác), <strong>người dùng tự chịu hoàn toàn trách nhiệm</strong>.
</div>

<h4>Giấy phép GPL-3.0 &amp; Điều khoản</h4>
<p class="rc-license-text"><strong>Ultimate RC tools</strong> được phát hành theo giấy phép <strong>GNU General Public License v3.0 (GPL-3.0)</strong>: bạn có quyền sử dụng, tìm hiểu, chia sẻ và chỉnh sửa mã nguồn. Mọi bản chỉnh sửa hoặc phân phối lại phải tiếp tục giữ giấy phép GPL-3.0 và công khai mã nguồn. Xem toàn văn tại <a class="rc-license-link" href="https://www.gnu.org/licenses/gpl-3.0.html" target="_blank" rel="noopener noreferrer">GNU GPL v3.0</a>.</p>
<p class="rc-license-text">Tiện ích được cung cấp nguyên trạng (<em>&ldquo;as-is&rdquo;</em>), không kèm theo bất kỳ bảo đảm nào. Việc tiếp tục cài đặt hoặc sử dụng đồng nghĩa với việc bạn đã đọc, hiểu rõ và đồng ý tự chịu trách nhiệm hoàn toàn cho cách sử dụng của mình.</p>
<p class="rc-license-meta">Ultimate RC tools · v${HUB_VER} · GPL-3.0</p>
`);
}

return { mountLicenseUI };
})();

// --- src/entries/app.js ---
// MAIN-world page entrypoint: composes core infrastructure and isolated features.
const { initConfig } = __m1;
const { log, whenBody } = __m2;
const { mountConsoleShell } = __m3;
const { initChatUxEarly, initChatUxRuntime, mountChatUxUI } = __m4;
const { initThemeRuntime, mountThemeUI } = __m5;
const { mountBackupUI } = __m6;
const { initNavIcons } = __m7;
const { initSourceFirstRuntime, mountSourceFirstUI } = __m8;
const { initOcrRuntime, mountOcrUI } = __m9;
const { mountUpdatesTrigger } = __m10;
const { mountMusicUI } = __m11;
const { mountCommandUI } = __m12;
const { mountLicenseUI } = __m13;

const HUB_VER = "5.0.0";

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


})();
