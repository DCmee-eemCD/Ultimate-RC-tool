// Source-first feature: recovers exact original assistant text from React fibers
// before falling back to local OCR. Mutually exclusive with explicit auto-OCR (`wip`).
import {cfg} from '../../core/config/config.js';
import {log, toast, tgHtml} from '../../core/utils/dom.js';
import {registerAction, registerHook, runAction} from '../../core/actions/registry.js';
import {containers, urlOfContainer, texCandidates, latexSourceOf, originalResult} from './fiber-reader.js';

export function initSourceFirstRuntime() {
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

export function mountSourceFirstUI({prependSectionAfterIntro}) {
  prependSectionAfterIntro(
    'ocr',
    tgHtml(['sourceFirst', 'Ưu tiên văn bản gốc', 'Dùng chữ gốc khi có; tự dùng OCR dự phòng nếu thiếu'], cfg)
  );
}
