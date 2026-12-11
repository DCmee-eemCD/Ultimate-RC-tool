// Image/video wallpaper fetching, video poster extraction, <video> playback,
// and Rust/JS automatic palette derivation from background images.
import {cfg, save} from '../../core/config/config.js';
import {paletteFromPixels} from '../../core/utils/color.js';
import {log, toast} from '../../core/utils/dom.js';
import {effectiveThemeMode, imagePaletteMode} from './palette-mode.js';

export const VID_KEY = 'chatKitBgVid';
export const VID_LOCAL = 'rc-vid:local';
export const VID_MAX = 14 * 1024 * 1024;

export const bgCache = {};
export const bgVid = {};

let syncInputsCallback = null;
export function setSyncInputs(fn) {
  syncInputsCallback = fn;
}

export const isVideoRef = u =>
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

export function bgSrc(u, onReady) {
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

export function ensureBgVideo() {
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

export function autoThemeFrom(src, force, onApplied) {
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
