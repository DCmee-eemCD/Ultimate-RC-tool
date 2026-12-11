// Chat UX feature: anti-copy/paste bypass, Enter-to-send, and answer image-copy.
import {cfg} from '../../core/config/config.js';
import {tgHtml} from '../../core/utils/dom.js';
import {initAntiBlock} from './anti-block.js';
import {initEnterSend} from './enter-send.js';
import {initImageCopy} from './image-copy.js';

export function initChatUxEarly() {
  initAntiBlock();
}

export function initChatUxRuntime() {
  initImageCopy();
  initEnterSend();
}

export function mountChatUxUI({appendSectionHtml}) {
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
