// Theme feature entrypoint: page theming, auto clock, console Giao diện tab,
// siteWide toggle, wallpaper upload, and portable theme transfer.
import {cfg, save} from '../../core/config/config.js';
import {esc, toast, tgHtml} from '../../core/utils/dom.js';
import {registerAction, registerHook} from '../../core/actions/registry.js';
import {PRESETS, COLOR_KEYS} from './presets.js';
import {syncThemeMode, checkThemeClock, applyDashboardTheme} from './palette-mode.js';
import {VID_KEY, VID_LOCAL, VID_MAX, bgCache, bgVid, bgSrc, ensureBgVideo, autoThemeFrom, setSyncInputs} from './wallpaper.js';
import {applyTheme} from './page-stylesheet.js';
import {mountThemeTransfer} from './theme-transfer.js';

const THEME_ICONS = [
  ['light', 'Sáng', 'sun', '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>'],
  ['dark', 'Tối', 'moon', '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>'],
  ['auto', 'Tự động theo giờ', 'sun-moon', '<path d="M12 2v2"/><path d="M14.837 16.385a6 6 0 1 1-7.223-7.222c.624-.147.97.66.715 1.248a4 4 0 0 0 5.26 5.259c.589-.255 1.396.09 1.248.715"/><path d="M16 12a4 4 0 0 0-4-4"/><path d="m19 5-1.256 1.256"/><path d="M20 12h2"/>'],
];

export function initThemeRuntime() {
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

export function mountThemeUI(consoleCtx) {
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
