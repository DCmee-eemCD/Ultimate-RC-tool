// Document-start anti-copy and anti-paste capture bypasses.
import {cfg} from '../../core/config/config.js';

export function initAntiBlock() {
  ['copy', 'cut', 'paste', 'contextmenu', 'selectstart', 'dragstart'].forEach(ev => {
    const key = ev === 'paste' ? 'antiPaste' : 'antiCopy';
    const stop = e => {
      if (cfg[key] !== false && !e.composedPath().some(n => n && n.id === 'rc-kit')) {
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener(ev, stop, true);
    document.addEventListener(ev, stop, true);
  });
}
