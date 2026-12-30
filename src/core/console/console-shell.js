// Main settings console shell (#rc-kit shadow DOM), 4-tab navigation, resize controls,
// companion layout coordinator, and clean registration hooks for features.
import {cfg, save, resetConfig} from '../config/config.js';
import {log, toast, paintRange} from '../utils/dom.js';
import {registerAction, runAction, runHook} from '../actions/registry.js';
import {initPanelLayout} from './panel-layout.js';
import {mountConsoleSize} from './console-size.js';

const HUB_VER = __HUB_VER__;
const CONSOLE_CSS = __CONSOLE_CSS__;
const GEAR_ICON_B64 = __GEAR_ICON_B64__;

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

export function mountConsoleShell(mountFeatures) {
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
