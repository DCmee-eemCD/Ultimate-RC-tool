// Mounts the embedded extension-origin full-settings backup iframe inside the Console Utilities tab.
import {registerHook} from '../../core/actions/registry.js';

export function mountBackupUI({root, $, appendSectionHtml, panel, togglePanel}) {
  appendSectionHtml(
    'feat',
    '<h4 class="mt">Sao lưu cài đặt</h4><iframe id="rc-backup-frame" class="rc-backup-frame" title="Sao lưu cài đặt"></iframe>'
  );

  const frame = $('#rc-backup-frame');
  const wrapper = root.querySelector('.w');
  if (!frame || !wrapper) return;

  const backupUrl = typeof RC !== 'undefined' && typeof RC.backupFrameUrl === 'string' ? RC.backupFrameUrl : '';
  let backupOrigin = '';
  if (backupUrl) {
    try {
      backupOrigin = new URL(backupUrl).origin;
      frame.src = backupUrl;
    } catch {
      backupOrigin = '';
    }
  }

  const syncTheme = () => {
    if (!backupOrigin || !frame.contentWindow) return;
    const style = getComputedStyle(wrapper);
    const colors = Object.fromEntries(
      ['--bg', '--fg', '--surface', '--line', '--acc', '--secondary', '--mut'].map(name => [
        name,
        style.getPropertyValue(name).trim(),
      ])
    );
    frame.contentWindow.postMessage({rcSettingsBackup: 'theme', colors}, backupOrigin);
  };

  frame.addEventListener('load', syncTheme);
  new MutationObserver(syncTheme).observe(wrapper, {attributes: true, attributeFilter: ['style', 'class']});
  registerHook('console:settingChanged', syncTheme);

  window.addEventListener('message', event => {
    if (!backupOrigin || event.source !== frame.contentWindow || event.origin !== backupOrigin) return;
    const data = event.data;
    if (data?.rcSettingsBackup === 'resize' && Number.isFinite(data.height)) {
      const clamped = Math.max(40, Math.min(600, Math.ceil(data.height)));
      frame.style.height = clamped + 'px';
    } else if (data?.rcSettingsBackup === 'imported') {
      location.reload();
    } else if (data?.rcSettingsBackup === 'escape' && panel?.classList.contains('open')) {
      togglePanel(false);
    }
  });
}
