// Enter to send, Shift+Enter for newline (Text <textarea> and Math <math-field>).
import {cfg} from '../../core/config/config.js';
import {log} from '../../core/utils/dom.js';

const ENTER_SEL = 'textarea.w-md-editor-text-input, .w-chat-input textarea, .w-chat-input math-field';
const valueOf = t => String((t && t.value) || '');

export function initEnterSend() {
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
