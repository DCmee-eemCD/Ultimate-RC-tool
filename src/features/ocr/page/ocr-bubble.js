// Renders selectable OCR text, tables, inline colored glyphs, diagrams, and toolbar
// inside an EduNext assistant message bubble without removing React's canvas container.
import {runAction} from '../../../core/actions/registry.js';
import {renderTextSeg} from './question-box.js';

const icon = path => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const COPY = icon('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>');
const PICTURE = icon('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 6-6 4 4 3-3 5 5"/>');
const TEXT = icon('<path d="M5 5h14M12 5v14M8 19h8"/>');
const CHECK = icon('<path d="m5 12 4 4L19 6"/>');

export function renderOcrTable(body, segment) {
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

export function applyToContainer(cont, text, segs) {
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
