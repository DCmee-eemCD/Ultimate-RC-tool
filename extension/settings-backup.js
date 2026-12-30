'use strict';

(() => {
  const EDU_NEXT_ORIGIN = 'https://fsc-edunext.fpt.edu.vn';
  const MAX_BYTES = 25 * 1024 * 1024;
  const embedded = window !== window.top;

  if (embedded) {
    document.documentElement.dataset.embedded = 'true';
    let lastHeight = 0;
    const reportHeight = () => {
      const shell = document.querySelector('.backup-shell');
      if (!shell) return;
      const height = Math.ceil(shell.getBoundingClientRect().height) + 2;
      if (height > 2 && height !== lastHeight) {
        lastHeight = height;
        parent.postMessage({rcSettingsBackup: 'resize', height}, EDU_NEXT_ORIGIN);
      }
    };
    const shell = document.querySelector('.backup-shell');
    if (shell && typeof ResizeObserver === 'function') {
      new ResizeObserver(reportHeight).observe(shell);
    }
    window.addEventListener('message', event => {
      if (event.source !== parent || event.origin !== EDU_NEXT_ORIGIN || event.data?.rcSettingsBackup !== 'theme') return;
      const names = {
        '--bg': '--bg',
        '--fg': '--fg',
        '--surface': '--surface',
        '--line': '--line',
        '--acc': '--acc',
        '--secondary': '--secondary',
        '--mut': '--muted',
      };
      for (const [name, target] of Object.entries(names)) {
        const value = event.data.colors?.[name];
        if (typeof value === 'string' && /^#[a-f\d]{6}$/i.test(value)) {
          document.body.style.setProperty(target, value);
        }
      }
    });
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        parent.postMessage({rcSettingsBackup: 'escape'}, EDU_NEXT_ORIGIN);
      }
    });
  }

  const byId = id => document.getElementById(id);

  function safeError(error) {
    const message = error instanceof Error ? error.message : String(error || 'Lỗi không xác định');
    return message || 'Lỗi không xác định';
  }

  function send(message) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = response => {
        if (settled) return;
        settled = true;
        const runtimeError = chrome.runtime.lastError;
        if (runtimeError) {
          reject(new Error(String(runtimeError.message || runtimeError)));
          return;
        }
        if (response?.error) reject(new Error(String(response.error)));
        else resolve(response?.result);
      };
      try {
        const returned = chrome.runtime.sendMessage(message, finish);
        if (returned && typeof returned.then === 'function') {
          returned.then(finish, error => {
            if (!settled) {
              settled = true;
              reject(new Error(safeError(error)));
            }
          });
        } else if (returned !== undefined) {
          finish(returned);
        }
      } catch (error) {
        if (!settled) {
          settled = true;
          reject(new Error(safeError(error)));
        }
      }
    });
  }

  function setStatus(message, state = '') {
    const el = byId('backup-status');
    el.textContent = message;
    if (state) el.dataset.state = state;
    else delete el.dataset.state;
  }

  function setBusy(busy) {
    byId('backup-export').disabled = busy;
    byId('backup-import').disabled = busy;
    byId('backup-file').disabled = busy;
  }

  async function onExport() {
    setBusy(true);
    setStatus('Đang xuất cài đặt…');
    try {
      const doc = await send({op: 'settings-backup-export'});
      const blob = new Blob([JSON.stringify(doc, null, 2)], {type: 'application/json'});
      if (blob.size > MAX_BYTES) {
        throw new Error('File sao lưu vượt quá 25 MB. Hãy dùng ảnh/video nhỏ hơn.');
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Ultimate-RC-settings.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setStatus('Đã xuất toàn bộ cài đặt (gồm cấu hình AI).', 'success');
    } catch (error) {
      setStatus('Không xuất được: ' + safeError(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function onImportFile(event) {
    const input = event.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    setBusy(true);
    setStatus('Đang nhập cài đặt…');
    try {
      if (file.size > MAX_BYTES) {
        throw new Error('File sao lưu tối đa 25 MB.');
      }
      const doc = JSON.parse(await file.text());
      const result = await send({op: 'settings-backup-import', doc});
      if (embedded) {
        setStatus('Đã nhập cài đặt. Đang tải lại trang…', 'success');
        parent.postMessage({rcSettingsBackup: 'imported'}, EDU_NEXT_ORIGIN);
      } else {
        const llmNote = result?.hasLlm
          ? (result.hasKey ? ' Đã khôi phục cả cấu hình và khóa API AI.' : ' Đã khôi phục cấu hình AI (không có khóa API).')
          : ' Giữ nguyên cấu hình AI hiện tại.';
        setStatus('Đã nhập cài đặt.' + llmNote + ' Hãy làm mới tab EduNext để áp dụng.', 'success');
      }
    } catch (error) {
      setStatus('Không nhập được: ' + safeError(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  function init() {
    byId('backup-export').addEventListener('click', () => { void onExport(); });
    byId('backup-import').addEventListener('click', () => { byId('backup-file').click(); });
    byId('backup-file').addEventListener('change', event => { void onImportFile(event); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
