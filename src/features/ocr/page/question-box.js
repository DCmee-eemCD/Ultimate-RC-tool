// Splits recognized or recovered text into plain segments and "Câu hỏi" / "Question" boxes.
import {cfg} from '../../../core/config/config.js';

export function splitQuestionBoxes(text) {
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

export function renderTextSeg(body, t, useQBox = cfg.qBox !== false) {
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
