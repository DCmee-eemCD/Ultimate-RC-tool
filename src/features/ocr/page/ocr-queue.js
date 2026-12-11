// Page-side OCR job queue, image observation (PerformanceObserver + drawImage hook),
// offscreen OCR dispatch, and bubble replacement lifecycle.
import {cfg} from '../../../core/config/config.js';
import {log, toast, whenBody} from '../../../core/utils/dom.js';
import {runAction} from '../../../core/actions/registry.js';
import {applyToContainer} from './ocr-bubble.js';

export const RES_RE = /chat-canvas|chats-artifacts/i;
export const PART_RE = /chat-assistant(?:%3A|:)([^%/:]+)(?:%3A|:)part-(\d+)/i;
export const groupId = u => { const m = PART_RE.exec(u); return m ? m[1] : u; };
export const partNo = u => { const m = PART_RE.exec(u); return m ? +m[2] : 0; };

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

export function createOcrQueue(deps = {}) {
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
