// OCR page feature entrypoint: bubble styles, queue/observers, Văn bản tab settings,
// OCR Reset button, and bottom-left #pill status/scan button.
import {cfg, save} from '../../../core/config/config.js';
import {log, toast, tgHtml} from '../../../core/utils/dom.js';
import {registerAction, registerHook, runAction} from '../../../core/actions/registry.js';
import {OCR_BUBBLE_CSS} from './ocr-bubble-styles.js';
import {createOcrQueue} from './ocr-queue.js';

let ocrQueue = null;
let renderStatusFn = () => {};

const hubAlive = () => !!GM_getValue('rc_ocr_status', {}).workers;
const closeHub = () => RC.ocrStop().catch(e => toast(e.message));

export function initOcrRuntime() {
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

export function mountOcrUI({$, $$, pill, appendSectionHtml}) {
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
