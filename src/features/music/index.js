// Music companion panel (#rc-music-toggle launcher + #rc-music-settings popover).
import {registerAction} from '../../core/actions/registry.js';
import {mountMusicPlayer} from './music-player.js';

export function mountMusicUI(consoleCtx) {
  const {$, panel, layoutCompanions} = consoleCtx;

  const musicIcon = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-eighth-notes preview-icon" aria-hidden="true"><path d="M21 16V3a1 1 0 0 0-1.28-.96l-10 2.917a1 1 0 0 0-.72.96V19"/><circle cx="18" cy="16" r="3"/><circle cx="6" cy="19" r="3"/></svg>';

  const musicSettings = document.createElement('div');
  musicSettings.className = 'music-settings';
  musicSettings.id = 'rc-music-settings';
  musicSettings.hidden = true;
  musicSettings.setAttribute('data-rc-panel', 'music');
  musicSettings.setAttribute('popover', 'manual');
  musicSettings.setAttribute('aria-label', 'Nhạc');
  musicSettings.innerHTML = `
    <header class="music-heading">${musicIcon}<h2>Nhạc</h2><button type="button" class="ui-btn ui-btn-ghost" aria-label="Đóng bảng nhạc">×</button></header>
    <h4>YouTube / Spotify</h4>
    <input id="rc-music-url" type="url" aria-label="Link YouTube / Spotify" placeholder="Dán link bài hát / playlist" style="box-sizing:border-box;width:100%;padding:9px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--fg)">
    <div class="row2 mt"><button class="sm fl" id="rc-music-load">Mở trình phát</button><button class="sm" id="rc-music-stop">Dừng</button></div>
    <div class="stat" id="rc-music-status">Không tự phát khi tải trang. Spotify có thể chỉ phát bản nghe thử; một số video không cho nhúng.</div>
    <a id="rc-music-external" target="_blank" rel="noopener noreferrer" hidden>Mở trên dịch vụ gốc ↗</a>`;

  const musicToggle = document.createElement('button');
  musicToggle.id = 'rc-music-toggle';
  musicToggle.type = 'button';
  musicToggle.className = 'ui-btn';
  musicToggle.setAttribute('data-rc-launcher', '2');
  musicToggle.innerHTML = musicIcon;
  musicToggle.title = 'Nhạc';
  musicToggle.setAttribute('aria-label', 'Mở bảng nhạc');
  musicToggle.setAttribute('aria-controls', musicSettings.id);
  musicToggle.setAttribute('aria-expanded', 'false');

  $('.w').append(musicToggle, musicSettings);
  const musicDismiss = musicSettings.querySelector('.music-heading button');

  const closeMusicSettings = (focus = true) => {
    if (musicSettings.matches(':popover-open')) musicSettings.hidePopover();
    musicSettings.hidden = true;
    musicToggle.setAttribute('aria-expanded', 'false');
    musicToggle.hidden = !panel.classList.contains('open');
    layoutCompanions();
    if (focus) musicToggle.focus({preventScroll: true});
  };

  const positionMusic = () => {
    const shown = panel.classList.contains('open');
    musicToggle.hidden = !shown || !musicSettings.hidden;
    if (!shown) closeMusicSettings(false);
    layoutCompanions();
  };

  musicToggle.addEventListener('click', () => {
    if (musicSettings.matches(':popover-open')) return closeMusicSettings();
    musicSettings.hidden = false;
    positionMusic();
    musicSettings.showPopover();
    musicToggle.setAttribute('aria-expanded', 'true');
    musicDismiss.focus({preventScroll: true});
  });

  musicDismiss.addEventListener('click', () => closeMusicSettings());

  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && musicSettings.matches(':popover-open')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      closeMusicSettings();
    }
  }, true);

  new ResizeObserver(positionMusic).observe(panel);
  panel.addEventListener('animationend', positionMusic);
  panel.addEventListener('transitionend', positionMusic);
  new MutationObserver(positionMusic).observe(panel, {attributes: true, attributeFilter: ['class', 'style']});
  window.addEventListener('resize', positionMusic);
  positionMusic();

  mountMusicPlayer(consoleCtx);

  registerAction('music:open', () => {
    if (musicToggle.getAttribute('aria-expanded') !== 'true') musicToggle.click();
  });
}
