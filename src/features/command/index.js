// Explicit command shell (rc-sh) for the settings companion row. User input
// only selects handlers from this registry; it is never evaluated as JavaScript.
import {runAction, registerHook} from '../../core/actions/registry.js';
import {cfg, save} from '../../core/config/config.js';

export function mountCommandUI({root, $, panel, setTab, togglePanel, layoutCompanions}) {
  const commandToggle = document.createElement('button');
  commandToggle.type = 'button';
  commandToggle.id = 'rc-command-toggle';
  commandToggle.className = 'ui-btn';
  commandToggle.setAttribute('data-rc-launcher', '0');
  commandToggle.setAttribute('aria-label', 'Mở bảng lệnh');
  commandToggle.setAttribute('aria-controls', 'rc-command-panel');
  commandToggle.setAttribute('aria-expanded', 'false');
  commandToggle.title = 'Lệnh (Alt+K)';
  commandToggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 9 3 3-3 3"/><path d="M13 15h3"/><rect x="3" y="4" width="18" height="16" rx="3"/></svg>';

  const commandPanel = document.createElement('dialog');
  commandPanel.id = 'rc-command-panel';
  commandPanel.className = 'rc-command-panel';
  commandPanel.hidden = true;
  commandPanel.dataset.exit = 'ok';
  commandPanel.setAttribute('data-rc-panel', 'command');
  commandPanel.setAttribute('popover', 'manual');
  commandPanel.setAttribute('aria-labelledby', 'rc-command-title');

  // Titlebar chrome
  const heading = document.createElement('header');
  heading.className = 'rc-command-heading';
  const liveDot = document.createElement('span');
  liveDot.className = 'rc-term-dot';
  liveDot.setAttribute('aria-hidden', 'true');
  const icon = document.createElement('span');
  icon.className = 'rc-terminal-icon';
  icon.innerHTML = commandToggle.innerHTML;
  icon.setAttribute('aria-hidden', 'true');
  const title = document.createElement('h2');
  title.id = 'rc-command-title';
  title.textContent = 'rc-sh';
  const cwdBadge = document.createElement('span');
  cwdBadge.className = 'rc-command-cwd';
  cwdBadge.textContent = '~theme';
  const spacer = document.createElement('span');
  spacer.className = 'rc-command-spacer';
  spacer.setAttribute('aria-hidden', 'true');
  const kicker = document.createElement('kbd');
  kicker.className = 'rc-command-kicker';
  kicker.textContent = 'Alt+K';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'ui-btn ui-btn-ghost';
  close.textContent = '×';
  close.setAttribute('aria-label', 'Đóng bảng lệnh');
  heading.append(liveDot, icon, title, cwdBadge, spacer, kicker, close);

  // Body
  const body = document.createElement('div');
  body.className = 'rc-command-body';

  const transcript = document.createElement('ol');
  transcript.id = 'rc-command-history';
  transcript.className = 'rc-command-history';
  transcript.setAttribute('role', 'log');
  transcript.setAttribute('aria-live', 'polite');
  transcript.setAttribute('aria-relevant', 'additions');
  transcript.tabIndex = 0;
  transcript.setAttribute('aria-label', 'Kết quả lệnh');

  const suggestions = document.createElement('ul');
  suggestions.id = 'rc-command-suggestions';
  suggestions.className = 'rc-command-suggestions';
  suggestions.setAttribute('aria-label', 'Lệnh gợi ý');
  suggestions.hidden = true;

  const search = document.createElement('search');
  search.className = 'rc-command-search';
  const form = document.createElement('form');
  form.noValidate = true;
  const label = document.createElement('label');
  label.className = 'rc-command-label';
  label.htmlFor = 'rc-command-input';
  label.textContent = 'Nhập lệnh';

  const prompt = document.createElement('span');
  prompt.className = 'rc-terminal-prompt';
  prompt.setAttribute('aria-hidden', 'true');
  const promptArrow = document.createElement('span');
  promptArrow.className = 'rc-prompt-arrow';
  promptArrow.textContent = '➜';
  const promptCwd = document.createElement('span');
  promptCwd.className = 'rc-prompt-cwd';
  promptCwd.textContent = '~theme';
  prompt.append(promptArrow, promptCwd);

  const inputWrap = document.createElement('div');
  inputWrap.className = 'rc-command-input-wrap';
  const ghost = document.createElement('span');
  ghost.className = 'rc-command-ghost';
  ghost.setAttribute('aria-hidden', 'true');
  const ghostPrefix = document.createElement('span');
  ghostPrefix.className = 'rc-ghost-prefix';
  const ghostSuffix = document.createElement('span');
  ghostSuffix.className = 'rc-ghost-suffix';
  ghost.append(ghostPrefix, ghostSuffix);

  const input = document.createElement('input');
  input.id = 'rc-command-input';
  input.type = 'text';
  input.className = 'ui-input';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.placeholder = 'gõ help hoặc ls...';
  input.setAttribute('aria-describedby', 'rc-command-help rc-command-status');
  inputWrap.append(ghost, input);

  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'ui-btn rc-terminal-submit';
  submit.textContent = '↵';
  submit.setAttribute('aria-label', 'Run command');
  form.append(label, prompt, inputWrap, submit);
  search.append(form);

  // Statusline footer
  const help = document.createElement('footer');
  help.id = 'rc-command-help';
  help.className = 'rc-command-help';
  const statusLeft = document.createElement('span');
  statusLeft.className = 'rc-statusline-left';
  const exitBadge = document.createElement('span');
  exitBadge.className = 'rc-exit-badge';
  exitBadge.textContent = 'exit 0';
  const cmdCount = document.createElement('span');
  cmdCount.className = 'rc-cmd-count';
  cmdCount.textContent = '0 cmds';
  statusLeft.append(exitBadge, cmdCount);
  const hints = document.createElement('span');
  hints.className = 'rc-statusline-hints';
  hints.textContent = 'Tab · ↑↓ · ^L · ^C';
  help.append(statusLeft, hints);

  const status = document.createElement('p');
  status.id = 'rc-command-status';
  status.className = 'rc-command-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.textContent = 'Sẵn sàng.';

  const SECRET_TIP_CHANCE = 0.05;
  const NORMAL_TIPS = Object.freeze([
    ['Gõ ', {code: 'help'}, ' hoặc ', {code: 'help <lệnh>'}, ' để xem hướng dẫn chi tiết từng lệnh.'],
    ['Gõ ', {code: 'ls'}, ' để liệt kê nhanh tất cả lệnh dạng lưới.'],
    ['Nhấn ', {code: 'Alt+K'}, ' để bật/tắt nhanh bảng lệnh mọi lúc.'],
    ['Dùng ', {code: 'Tab'}, ' hoặc ', {code: '→'}, ' để tự động điền gợi ý lệnh.'],
    ['Ghép nhiều lệnh bằng ', {code: '&&'}, ' hoặc ', {code: ';'}, ' (vd: ', {code: 'theme pink && tab text'}, ').'],
    ['Thử ', {code: 'theme pink'}, ' hoặc ', {code: 'help theme'}, ' để đổi bảng màu nhanh.'],
    ['Gõ ', {code: 'mode auto'}, ' để màu giao diện tự khớp theo hình nền.'],
    ['Gõ ', {code: 'size wide'}, ' để mở rộng bảng cài đặt.'],
    ['Gõ ', {code: 'ocr scan'}, ' để quét lại ảnh mới nhất ngay lập tức.'],
    ['Gõ ', {code: 'status'}, ' để xem nhanh cấu hình và bảng màu hiện tại.'],
    ['Dùng ', {code: '^L'}, ' để xoá màn hình và ', {code: '^C'}, ' để huỷ dòng đang gõ.'],
    ['Gõ ', {code: 'tip'}, ' bất cứ lúc nào để xem một mẹo ngẫu nhiên khác.'],
  ]);
  const SECRET_TIPS = Object.freeze([
    ['Thử gõ ', {code: 'rainbow on'}, ' để biến cả trang web thành cầu vồng chuyển động...'],
    ['Thử gõ ', {code: 'blur preset vapor'}, ' để bật kính mờ sâu vượt giới hạn UI...'],
    ['Khẩn cấp? Gõ ', {code: 'panic'}, ' hoặc ', {code: 'panic --stealth'}, ' để ẩn sạch mọi bảng trong tích tắc...'],
  ]);
  const buildTipNode = () => {
    const isSecret = Math.random() < SECRET_TIP_CHANCE;
    const pool = isSecret ? SECRET_TIPS : NORMAL_TIPS;
    const parts = pool[Math.floor(Math.random() * pool.length)];
    const el = document.createElement('p');
    el.className = 'rc-cmd-tip' + (isSecret ? ' is-secret' : '');
    const badge = document.createElement('span');
    badge.className = 'rc-tip-badge';
    badge.textContent = isSecret ? 'SECRET' : 'TIP';
    el.append(badge, ' ');
    parts.forEach(part => {
      if (typeof part === 'string') el.append(part);
      else {
        const code = document.createElement('code');
        code.textContent = part.code;
        el.append(code);
      }
    });
    return el;
  };

  const appendWelcome = () => {
    const welcome = document.createElement('li');
    welcome.className = 'rc-command-line output';
    const banner = document.createElement('div');
    banner.className = 'rc-command-banner';
    const bannerTitle = document.createElement('p');
    bannerTitle.className = 'rc-banner-title';
    const bannerTag = document.createElement('span');
    bannerTag.className = 'rc-banner-tag';
    bannerTag.textContent = 'rc-sh';
    const bannerName = document.createElement('span');
    bannerName.textContent = 'Ultimate RC Shell';
    bannerTitle.append(bannerTag, bannerName);
    const bannerSub = document.createElement('p');
    bannerSub.className = 'rc-banner-sub';
    bannerSub.append('Gõ ');
    const cHelp = document.createElement('code');
    cHelp.textContent = 'help';
    const cStatus = document.createElement('code');
    cStatus.textContent = 'status';
    const cLs = document.createElement('code');
    cLs.textContent = 'ls';
    bannerSub.append(cHelp, ', ', cStatus, ' hoặc ', cLs, ' để bắt đầu.');
    banner.append(bannerTitle, bannerSub, buildTipNode());
    welcome.append(banner);
    transcript.append(welcome);
  };
  appendWelcome();

  body.append(transcript, suggestions, search, help, status);
  commandPanel.append(heading, body);
  $('.w').append(commandToggle, commandPanel);

  // State
  let commandHistory = [];
  let historyIndex = -1;
  let historyDraft = '';
  let executedCount = 0;
  let lastExitCode = 0;
  let currentGhostSuffix = '';
  let currentMatches = [];
  let activeSuggestion = -1;

  // Shell-only runtime power state (kept outside DEFAULTS to preserve backup's 41-key schema).
  const deepBlur = {sat: null, bright: null, contrast: null, bubbles: 0, page: 0};
  const rainbowState = {on: false, style: 'rgb', speed: 1.7, scope: 'full'};

  const RAINBOW_STYLES = Object.freeze({
    rgb: '#ff004c,#ff8c00,#ffe600,#00e676,#00b0ff,#7c4dff,#ff00aa,#ff004c',
    neon: '#ff00ff,#00f5ff,#39ff14,#ffe600,#ff007f,#ff00ff',
    pastel: '#ff9a9e,#fad0c4,#fbc2eb,#a6c1ee,#84fab0,#8fd3f4,#ff9a9e',
    cyber: '#00f5ff,#0080ff,#7c3aed,#ec4899,#f43f5e,#00f5ff',
    aurora: '#00ff87,#60efff,#4f46e5,#a855f7,#ec4899,#00ff87',
  });
  const BLUR_PRESETS = Object.freeze({
    frost: {bgBlur: 24, glass: true, glassBlur: 28, glassAlpha: 45, sat: 160, bright: 108, contrast: 105, bubbles: 14, page: 16},
    vapor: {bgBlur: 36, glass: true, glassBlur: 32, glassAlpha: 38, sat: 200, bright: 112, contrast: 110, bubbles: 18, page: 22},
    crystal: {bgBlur: 12, glass: true, glassBlur: 18, glassAlpha: 28, sat: 140, bright: 105, contrast: 108, bubbles: 10, page: 10},
    obsidian: {bgBlur: 48, glass: true, glassBlur: 40, glassAlpha: 72, sat: 115, bright: 78, contrast: 118, bubbles: 20, page: 26},
  });

  const doubleStops = stops => {
    const list = stops.split(',');
    return list.concat(list.slice(1)).join(',');
  };
  const shellRootWrap = $('.w');
  const syncRainbowChrome = () => {
    const grad = 'linear-gradient(135deg,' + doubleStops(RAINBOW_STYLES[rainbowState.style] || RAINBOW_STYLES.rgb) + ')';
    const aiHost = document.querySelector('.rc-answer-host');
    if (rainbowState.on) {
      shellRootWrap.dataset.rainbow = 'on';
      shellRootWrap.dataset.rainbowScope = rainbowState.scope;
      shellRootWrap.style.setProperty('--rc-rainbow-grad', grad);
      shellRootWrap.style.setProperty('--rc-rainbow-speed', rainbowState.speed + 's');
      if (aiHost) {
        aiHost.dataset.rainbow = 'on';
        aiHost.style.setProperty('--rc-rainbow-grad', grad);
        aiHost.style.setProperty('--rc-rainbow-speed', rainbowState.speed + 's');
      }
    } else {
      delete shellRootWrap.dataset.rainbow;
      delete shellRootWrap.dataset.rainbowScope;
      shellRootWrap.style.removeProperty('--rc-rainbow-grad');
      shellRootWrap.style.removeProperty('--rc-rainbow-speed');
      if (aiHost) {
        delete aiHost.dataset.rainbow;
        aiHost.style.removeProperty('--rc-rainbow-grad');
        aiHost.style.removeProperty('--rc-rainbow-speed');
      }
    }
  };

  const hasDeepBlurOverride = () =>
    deepBlur.sat !== null || deepBlur.bright !== null || deepBlur.contrast !== null || deepBlur.bubbles > 0 || deepBlur.page > 0;

  const resetDeepBlur = () => {
    deepBlur.sat = null;
    deepBlur.bright = null;
    deepBlur.contrast = null;
    deepBlur.bubbles = 0;
    deepBlur.page = 0;
  };

  const buildBackdropFilter = blurPx => {
    const parts = ['blur(' + Math.max(0, blurPx) + 'px)'];
    if (deepBlur.sat !== null) parts.push('saturate(' + deepBlur.sat + '%)');
    if (deepBlur.bright !== null) parts.push('brightness(' + deepBlur.bright + '%)');
    if (deepBlur.contrast !== null) parts.push('contrast(' + deepBlur.contrast + '%)');
    return parts.join(' ');
  };

  registerHook('theme:pageCssAfter', () => {
    const chunks = [];
    if (hasDeepBlurOverride()) {
      const panelBlur = deepBlur.page > 0 ? deepBlur.page : Math.max(0, +cfg.glassBlur || 0);
      if (deepBlur.page > 0 || deepBlur.sat !== null || deepBlur.bright !== null || deepBlur.contrast !== null) {
        const filterVal = buildBackdropFilter(panelBlur);
        chunks.push(
          `html body .chat-popup, html body #lesson-sidebar, html body .cl-card, html body .MuiPaper-root, html body .ant-card { backdrop-filter:${filterVal} !important; -webkit-backdrop-filter:${filterVal} !important; }`
        );
      }
      if (deepBlur.bubbles > 0) {
        const bubbleFilter = buildBackdropFilter(deepBlur.bubbles);
        chunks.push(
          `html body .message-container { backdrop-filter:${bubbleFilter} !important; -webkit-backdrop-filter:${bubbleFilter} !important; }`
        );
      }
    }
    if (rainbowState.on) {
      const stops = doubleStops(RAINBOW_STYLES[rainbowState.style] || RAINBOW_STYLES.rgb);
      const dur = Math.max(0.2, Math.min(15, +rainbowState.speed || 1.7));
      chunks.push(`
@keyframes rc-rainbow-flow { 0%{background-position:0px 0px} 100%{background-position:200px 200px} }
@keyframes rc-rainbow-flow-bg { 0%{background-position:0 0,0px 0px} 100%{background-position:0 0,200px 200px} }
@keyframes rc-rainbow-hue { 0%{filter:hue-rotate(0deg)} 100%{filter:hue-rotate(360deg)} }
html body :is(.w-header-new-btn,.w-send-btn:not([disabled]),.ant-btn-primary,.ant-btn-color-primary.ant-btn-variant-solid,.w-segment--active,.cl-semester-nav__item--active,.cl-card__icon,.cl-card__badge,.cl-card__chat-btn,.cl-card__arrow,.cl-notice,.w-lesson-item--active,.w-lesson-item__index,.message-container.message-user,.MuiTabs-indicator) {
  background-image:linear-gradient(135deg,${stops}) !important;
  background-size:400px 400px !important;
  background-repeat:repeat !important;
  animation:rc-rainbow-flow ${dur}s linear infinite !important;
  border-color:transparent !important;
  color:#fff !important;
  text-shadow:0 1px 3px rgba(0,0,0,.45) !important;
}
html body .message-container.message-user :is(p,span,li,td,th,strong,em,code,a) { color:#fff !important; text-shadow:0 1px 2px rgba(0,0,0,.35) !important; }
html body .w-chat-input__card, html body #lesson-sidebar .w-lesson-item--active {
  border-color:rgba(168,85,247,.75) !important;
  box-shadow:0 0 0 1px rgba(56,189,248,.45),0 0 14px rgba(236,72,153,.28) !important;
  animation:rc-rainbow-hue ${dur}s linear infinite !important;
}`);
      if (rainbowState.scope === 'full' || rainbowState.scope === 'hyper') {
        chunks.push(`
html, body, html body .chat-overlay, html body .chat-window, html body .chat-popup, html body .chat-body, html body .chat-content, html body .left-navigation, html body .homepage-left-container, html body .MuiBox-root:has(.MuiPaper-root) {
  background-image:linear-gradient(135deg,${stops}) !important;
  background-size:400px 400px !important;
  background-repeat:repeat !important;
  animation:rc-rainbow-flow ${dur}s linear infinite !important;
}
html body :is(#lesson-sidebar,#lesson-sidebar > div:first-child,.w-chat-header,.chat-footer,.w-chat-input,.w-chat-input__card,.w-chat-input__intent-panel,.w-lesson-item,.w-sidebar-btn,.w-filter-badge,.w-chat-input__tabs,.w-chat-header__tools,.message-font-size-button,.cl-card,.cl-card__footer,.cl-semester-nav,.cl-semester-nav__header,.cl-toolbar__search-input,.cl-header__right button,.MuiPaper-root,.MuiTableCell-head,.table-header,.MuiTabs-root.edu-tabs-header,.MuiMenu-paper,.dropdown-menu,.modal-content,.ant-modal-content,.ant-card,.ant-dropdown-menu,.message-container.message-assistant,.rc-ocr-bubble) {
  background-image:linear-gradient(rgba(10,14,22,.52),rgba(10,14,22,.66)),linear-gradient(135deg,${stops}) !important;
  background-size:100% 100%,400px 400px !important;
  background-repeat:no-repeat,repeat !important;
  animation:rc-rainbow-flow-bg ${dur}s linear infinite !important;
  color:#f8fafc !important;
  border-color:rgba(255,255,255,.22) !important;
  backdrop-filter:blur(12px) saturate(1.25) !important;
  -webkit-backdrop-filter:blur(12px) saturate(1.25) !important;
}
html body :is(.message-container.message-assistant,.w-chat-header,.chat-footer,.w-chat-input,#lesson-sidebar,.cl-card,.cl-semester-nav,.cl-header,.cl-toolbar,.left-navigation,.MuiPaper-root,.ant-card,.MuiMenu-paper,.ant-dropdown-menu,.rc-ocr-bubble) :is(p,span,li,td,th,strong,em,code,a,h1,h2,h3,h4,button,label) {
  color:#f1f5f9 !important;
}`);
      }
      if (rainbowState.scope === 'hyper') {
        chunks.push(`
html body :is(.message-container.message-assistant,.cl-card,.MuiPaper-root,.ant-card) {
  border:1px solid rgba(125,211,252,.8) !important;
  box-shadow:0 0 0 1px rgba(236,72,153,.45),0 0 22px rgba(124,58,237,.45) !important;
  animation:rc-rainbow-flow-bg ${dur}s linear infinite, rc-rainbow-hue ${dur}s linear infinite !important;
}`);
      }
    }
    return chunks.join('\n');
  });

  const syncInputValue = (key, value) => {
    const control = root.querySelector('input[data-k="' + key + '"]');
    if (!control) return;
    if (control.type === 'checkbox') control.checked = Boolean(value);
    else control.value = String(value);
  };

  const clampNum = (raw, min, max, label) => {
    const num = Number(raw);
    if (!Number.isFinite(num) || num < min || num > max) {
      throw new Error(label + ' phải nằm trong khoảng ' + min + '–' + max + '.');
    }
    return Math.round(num);
  };

  const normalize = value => String(value || '').trim().toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

  const getCurrentTab = () => {
    const selected = root.querySelector('[role="tab"][aria-selected="true"]');
    return selected?.getAttribute('data-tab') || cfg.uiTab || 'theme';
  };
  const getCwd = () => '~' + getCurrentTab();
  const syncCwd = () => {
    const cwd = getCwd();
    cwdBadge.textContent = cwd;
    promptCwd.textContent = cwd;
  };

  const setExitCode = code => {
    lastExitCode = code;
    commandPanel.dataset.exit = code === 0 ? 'ok' : 'error';
    exitBadge.textContent = 'exit ' + code;
    exitBadge.classList.toggle('is-err', code !== 0);
  };
  const syncCmdCount = () => {
    cmdCount.textContent = executedCount + (executedCount === 1 ? ' cmd' : ' cmds');
  };

  const appendLine = (kind, value) => {
    const line = document.createElement('li');
    line.className = 'rc-command-line ' + kind;
    if (value instanceof Node) line.append(value);
    else line.textContent = value;
    transcript.append(line);
    while (transcript.children.length > 48) transcript.firstElementChild.remove();
    transcript.scrollTop = transcript.scrollHeight;
  };

  const appendEcho = (raw, cancelled = false) => {
    const line = document.createElement('li');
    line.className = 'rc-command-line command';
    const arrow = document.createElement('span');
    arrow.className = 'rc-echo-prompt' + (cancelled ? ' is-cancel' : '');
    arrow.textContent = '➜';
    const cwd = document.createElement('span');
    cwd.className = 'rc-echo-cwd';
    cwd.textContent = getCwd();
    line.append(arrow, cwd);
    const trimmed = String(raw || '').trim();
    if (trimmed) {
      const spaceIdx = trimmed.search(/\s/);
      const cmdPart = spaceIdx < 0 ? trimmed : trimmed.slice(0, spaceIdx);
      const argPart = spaceIdx < 0 ? '' : trimmed.slice(spaceIdx).trim();
      const cmdSpan = document.createElement('span');
      cmdSpan.className = 'rc-echo-cmd';
      cmdSpan.textContent = cmdPart;
      line.append(cmdSpan);
      if (argPart) {
        const argSpan = document.createElement('span');
        argSpan.className = 'rc-echo-args';
        argSpan.textContent = argPart;
        line.append(argSpan);
      }
    }
    if (cancelled) {
      const ctrl = document.createElement('span');
      ctrl.className = 'rc-echo-cancel';
      ctrl.textContent = '^C';
      line.append(ctrl);
    }
    transcript.append(line);
    while (transcript.children.length > 48) transcript.firstElementChild.remove();
    transcript.scrollTop = transcript.scrollHeight;
  };

  const closeCommand = (focus = true) => {
    if (commandPanel.matches(':popover-open')) commandPanel.hidePopover();
    commandPanel.hidden = true;
    commandToggle.hidden = !panel.classList.contains('open');
    commandToggle.setAttribute('aria-expanded', 'false');
    layoutCompanions();
    if (focus && !commandToggle.hidden) commandToggle.focus({preventScroll: true});
  };
  const positionCommand = () => {
    if (!panel.classList.contains('open')) return closeCommand(false);
    commandToggle.hidden = !panel.classList.contains('open') || !commandPanel.hidden;
    layoutCompanions();
  };
  const clickExisting = (selector, message) => {
    const control = root.querySelector(selector);
    if (!control) throw new Error(message || 'Không tìm thấy điều khiển này.');
    control.click();
  };
  const setToggle = (key, enabled) => {
    const control = root.querySelector('input[data-k="' + key + '"]');
    if (!control) throw new Error('Không tìm thấy tuỳ chọn ' + key + '.');
    if (control.checked !== enabled) control.click();
  };

  const tabNames = Object.freeze({
    theme: 'theme', appearance: 'theme', 'giao-dien': 'theme', giaodien: 'theme',
    feat: 'feat', utilities: 'feat', utility: 'feat', 'tien-ich': 'feat', tienich: 'feat',
    ocr: 'ocr', text: 'ocr', 'van-ban': 'ocr', vanban: 'ocr',
    license: 'license', tos: 'license', 'giay-phep': 'license', giayphep: 'license', disclaimer: 'license', 'mien-tru': 'license', mientru: 'license',
  });
  const presetNames = Object.freeze({
    '0': 0, discord: 0, 'discord-dark': 0, discorddark: 0,
    '1': 1, default: 1, 'mac-dinh': 1, macdinh: 1,
    '2': 2, dark: 2, indigo: 2, toi: 2,
    '3': 3, pink: 3, hong: 3,
    '4': 4, green: 4, rung: 4,
    '5': 5, sunset: 5, 'hoang-hon': 5, hoanghon: 5,
  });
  const modeNames = Object.freeze({
    dark: 'dark', toi: 'dark',
    light: 'light', sang: 'light',
    auto: 'auto', 'tu-dong': 'auto', tudong: 'auto',
  });
  const sizeNames = Object.freeze({
    '0': 0, compact: 0, gon: 0, small: 0,
    '1': 1, default: 1, 'mac-dinh': 1, macdinh: 1, reset: 1, normal: 1,
    '2': 2, wide: 2, rong: 2, large: 2,
  });

  const renderThemeHelp = () => {
    const presets = runAction('theme:getPresets') || [];
    const section = document.createElement('section');
    section.className = 'rc-command-theme-help';
    section.lang = 'vi';
    const h3 = document.createElement('h3');
    h3.textContent = 'Bảng màu';
    const hint = document.createElement('p');
    hint.textContent = 'Chọn để áp dụng, hoặc gõ lệnh bên dưới.';
    const choices = document.createElement('ul');
    choices.className = 'rc-command-theme-grid';
    ['discord', 'default', 'dark', 'pink', 'green', 'sunset'].forEach(key => {
      const preset = presets[presetNames[key]];
      if (!preset) return;
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'rc-command-theme-choice';
      button.setAttribute('aria-label', 'Áp dụng ' + preset.n + ' (theme ' + key + ')');
      const swatches = document.createElement('span');
      swatches.className = 'rc-command-theme-swatches';
      swatches.setAttribute('aria-hidden', 'true');
      ['primary', 'userBubble', 'botBubble', 'pageBg'].forEach(color => {
        const swatch = document.createElement('span');
        swatch.style.backgroundColor = preset.c[color];
        swatches.append(swatch);
      });
      const name = document.createElement('span');
      name.className = 'rc-command-theme-name';
      name.textContent = preset.n;
      const usage = document.createElement('code');
      usage.textContent = 'theme ' + key;
      button.append(swatches, name, usage);
      button.addEventListener('click', () => { execute('theme ' + key); input.focus({preventScroll: true}); });
      item.append(button);
      choices.append(item);
    });
    section.append(h3, hint, choices);
    return {content: section, message: 'Chọn một trong 6 bảng màu để áp dụng.'};
  };

  const HELP_GROUPS = Object.freeze([
    {id: 'ui', label: 'Giao diện & Bảng'},
    {id: 'tools', label: 'Công cụ'},
    {id: 'shell', label: 'Shell'},
  ]);
  const groupLabelById = new Map([
    ...HELP_GROUPS.map(g => [g.id, g.label]),
    ['power', 'Bí mật'],
  ]);

  const renderHelpList = () => {
    const card = document.createElement('section');
    card.className = 'rc-cmd-help-card';

    HELP_GROUPS.forEach(group => {
      const members = commandRegistry.filter(c => c.group === group.id && !c.secret);
      if (!members.length) return;
      const section = document.createElement('div');
      section.className = 'rc-cmd-help-group';
      const titleEl = document.createElement('h3');
      titleEl.className = 'rc-cmd-help-group-title';
      titleEl.textContent = group.label;
      section.append(titleEl);

      members.forEach(command => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'rc-cmd-help-item';
        btn.title = 'Điền lệnh: ' + command.usage;
        const head = document.createElement('span');
        head.className = 'rc-cmd-help-row';
        const nameEl = document.createElement('span');
        nameEl.className = 'rc-cmd-help-name';
        nameEl.textContent = command.name;
        head.append(nameEl);
        const argSig = command.usage.slice(command.name.length).trim();
        if (argSig) {
          const usageEl = document.createElement('span');
          usageEl.className = 'rc-cmd-help-usage';
          usageEl.textContent = argSig;
          head.append(usageEl);
        }
        const desc = document.createElement('span');
        desc.className = 'rc-cmd-help-desc';
        desc.textContent = command.description;
        btn.append(head, desc);
        btn.addEventListener('click', () => {
          input.value = command.name + (command.args?.length || command.name === 'echo' ? ' ' : '');
          input.focus({preventScroll: true});
          updateAssist(true);
        });
        section.append(btn);
      });
      card.append(section);
    });

    const footer = document.createElement('div');
    footer.className = 'rc-cmd-help-footer';
    const shortcuts = document.createElement('p');
    const scTokens = [
      ['Tab', ' gợi ý · '],
      ['→', ' nhận nhanh · '],
      ['↑↓', ' lịch sử · '],
      ['^L', ' xoá · '],
      ['^C', ' huỷ · '],
      ['^U', ' xoá dòng'],
    ];
    scTokens.forEach(([key, label]) => {
      const k = document.createElement('code');
      k.textContent = key;
      shortcuts.append(k, label);
    });
    const tip = document.createElement('p');
    const cChainAnd = document.createElement('code');
    cChainAnd.textContent = '&&';
    const cChainSemi = document.createElement('code');
    cChainSemi.textContent = ';';
    const cHelpCmd = document.createElement('code');
    cHelpCmd.textContent = 'help <lệnh>';
    const cHelpOcr = document.createElement('code');
    cHelpOcr.textContent = 'help ocr';
    const cHelpTheme = document.createElement('code');
    cHelpTheme.textContent = 'help theme';
    tip.append(cChainAnd, ' / ', cChainSemi, ' ghép lệnh · gõ ', cHelpCmd, ' (vd: ', cHelpOcr, ', ', cHelpTheme, ') để xem chi tiết.');
    footer.append(shortcuts, tip, buildTipNode());
    card.append(footer);

    return {content: card, message: 'Danh sách ' + commandRegistry.filter(c => !c.secret).length + ' lệnh có sẵn (gõ help <lệnh> để xem chi tiết).'};
  };

  const renderCommandHelp = target => {
    const card = document.createElement('section');
    card.className = 'rc-cmd-man';

    const head = document.createElement('div');
    head.className = 'rc-man-head';
    const nameEl = document.createElement('h3');
    nameEl.textContent = target.name;
    const tagEl = document.createElement('span');
    tagEl.className = 'rc-man-tag';
    tagEl.textContent = groupLabelById.get(target.group) || target.group;
    head.append(nameEl, tagEl);

    const descEl = document.createElement('p');
    descEl.className = 'rc-man-desc';
    descEl.textContent = target.description;

    const addRow = (labelText, valueNode) => {
      const row = document.createElement('div');
      row.className = 'rc-man-row';
      const label = document.createElement('span');
      label.className = 'rc-man-label';
      label.textContent = labelText;
      row.append(label, valueNode);
      card.append(row);
    };

    card.append(head, descEl);

    const usageCode = document.createElement('code');
    usageCode.className = 'rc-man-code';
    usageCode.textContent = target.usage;
    addRow('Cú pháp', usageCode);

    if (target.aliases?.length) {
      const wrap = document.createElement('div');
      wrap.className = 'rc-man-chips';
      target.aliases.forEach(alias => {
        const pill = document.createElement('span');
        pill.className = 'rc-man-chip is-static';
        pill.textContent = alias;
        wrap.append(pill);
      });
      addRow('Bí danh', wrap);
    }

    if (target.args?.length) {
      const wrap = document.createElement('div');
      wrap.className = 'rc-man-chips';
      target.args.forEach(arg => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'rc-man-chip';
        chip.textContent = arg;
        chip.addEventListener('click', () => {
          input.value = target.name + ' ' + arg;
          input.focus({preventScroll: true});
          updateAssist(false);
        });
        wrap.append(chip);
      });
      addRow('Tham số', wrap);
    }

    if (target.examples?.length) {
      const wrap = document.createElement('div');
      wrap.className = 'rc-man-chips';
      target.examples.forEach(example => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'rc-man-chip is-example';
        chip.textContent = example;
        chip.addEventListener('click', () => {
          input.value = example;
          input.focus({preventScroll: true});
          updateAssist(false);
        });
        wrap.append(chip);
      });
      addRow('Ví dụ', wrap);
    }

    return {content: card, message: target.name + ': ' + target.usage + ' — ' + target.description};
  };

  const renderStatusCard = () => {
    const card = document.createElement('section');
    card.className = 'rc-cmd-status-card';
    const head = document.createElement('div');
    head.className = 'rc-status-head';
    const userHost = document.createElement('span');
    userHost.textContent = 'rc@edunext';
    const meta = document.createElement('span');
    meta.textContent = getCwd() + ' · ' + (panel.offsetWidth || cfg.consoleWidth) + '×' + (panel.offsetHeight || cfg.consoleHeight);
    head.append(userHost, meta);

    const grid = document.createElement('div');
    grid.className = 'rc-status-grid';
    const rows = [
      ['tab', getCurrentTab(), ''],
      ['mode', cfg.imageThemeMode || 'dark', ''],
      ['source', cfg.sourceFirst ? 'on' : 'off', cfg.sourceFirst ? 'is-on' : 'is-off'],
      ['ocr', cfg.wip ? 'on' : 'off', cfg.wip ? 'is-on' : 'is-off'],
      ['enter', cfg.enterSend ? 'send' : 'newline', cfg.enterSend ? 'is-on' : 'is-off'],
      ['rainbow', rainbowState.on ? rainbowState.style + ' · ' + rainbowState.scope + ' · ' + rainbowState.speed + 's' : 'off', rainbowState.on ? 'is-on' : 'is-off'],
      ['blur', 'bg:' + (cfg.bgBlur || 0) + ' glass:' + (cfg.glass ? (cfg.glassBlur || 0) + 'px' : 'off') + (hasDeepBlurOverride() ? ' *' : ''), hasDeepBlurOverride() || cfg.bgBlur > 0 || cfg.glass ? 'is-on' : ''],
      ['history', commandHistory.length + ' entries', ''],
    ];
    rows.forEach(([k, v, cls]) => {
      const keyEl = document.createElement('span');
      keyEl.className = 'rc-status-key';
      keyEl.textContent = k;
      const valEl = document.createElement('span');
      valEl.className = 'rc-status-val' + (cls ? ' ' + cls : '');
      valEl.textContent = v;
      grid.append(keyEl, valEl);
    });

    const palette = document.createElement('div');
    palette.className = 'rc-status-palette';
    palette.setAttribute('aria-hidden', 'true');
    ['primary', 'userBubble', 'botBubble', 'pageBg'].forEach(colorKey => {
      const sw = document.createElement('span');
      sw.style.backgroundColor = cfg[colorKey] || '#334155';
      palette.append(sw);
    });

    card.append(head, grid, palette);
    return {content: card, message: 'Trạng thái: tab ' + getCurrentTab() + ', mode ' + (cfg.imageThemeMode || 'dark') + '.'};
  };

  const renderBlurStatusCard = () => {
    const card = document.createElement('section');
    card.className = 'rc-cmd-status-card';
    const head = document.createElement('div');
    head.className = 'rc-status-head';
    const titleEl = document.createElement('span');
    titleEl.textContent = 'blur · backdrop';
    const meta = document.createElement('span');
    meta.textContent = hasDeepBlurOverride() ? 'custom active' : 'default';
    head.append(titleEl, meta);

    const grid = document.createElement('div');
    grid.className = 'rc-status-grid';
    const rows = [
      ['bgBlur', (cfg.bgBlur || 0) + 'px', (cfg.bgBlur || 0) > 20 ? 'is-on' : ''],
      ['glass', cfg.glass ? 'on' : 'off', cfg.glass ? 'is-on' : 'is-off'],
      ['glassBlur', (cfg.glassBlur || 0) + 'px', ''],
      ['glassAlpha', (cfg.glassAlpha ?? 55) + '%', ''],
      ['sat', deepBlur.sat !== null ? deepBlur.sat + '%' : 'auto', deepBlur.sat !== null ? 'is-on' : ''],
      ['bright', deepBlur.bright !== null ? deepBlur.bright + '%' : 'auto', deepBlur.bright !== null ? 'is-on' : ''],
      ['contrast', deepBlur.contrast !== null ? deepBlur.contrast + '%' : 'auto', deepBlur.contrast !== null ? 'is-on' : ''],
      ['bubbles', deepBlur.bubbles > 0 ? deepBlur.bubbles + 'px' : 'off', deepBlur.bubbles > 0 ? 'is-on' : ''],
      ['page', deepBlur.page > 0 ? deepBlur.page + 'px' : 'off', deepBlur.page > 0 ? 'is-on' : ''],
    ];
    rows.forEach(([k, v, cls]) => {
      const keyEl = document.createElement('span');
      keyEl.className = 'rc-status-key';
      keyEl.textContent = k;
      const valEl = document.createElement('span');
      valEl.className = 'rc-status-val' + (cls ? ' ' + cls : '');
      valEl.textContent = v;
      grid.append(keyEl, valEl);
    });
    card.append(head, grid);
    return {content: card, message: 'Trạng thái blur: bg ' + (cfg.bgBlur || 0) + 'px, glass ' + (cfg.glass ? 'on' : 'off') + '.'};
  };

  const renderRainbowStatusCard = () => {
    const card = document.createElement('section');
    card.className = 'rc-cmd-status-card';
    const head = document.createElement('div');
    head.className = 'rc-status-head';
    const titleEl = document.createElement('span');
    titleEl.textContent = 'rainbow';
    const meta = document.createElement('span');
    meta.textContent = rainbowState.on ? 'running' : 'stopped';
    head.append(titleEl, meta);

    const grid = document.createElement('div');
    grid.className = 'rc-status-grid';
    [
      ['state', rainbowState.on ? 'on' : 'off', rainbowState.on ? 'is-on' : 'is-off'],
      ['style', rainbowState.style, ''],
      ['speed', rainbowState.speed + 's', ''],
      ['scope', rainbowState.scope, ''],
    ].forEach(([k, v, cls]) => {
      const keyEl = document.createElement('span');
      keyEl.className = 'rc-status-key';
      keyEl.textContent = k;
      const valEl = document.createElement('span');
      valEl.className = 'rc-status-val' + (cls ? ' ' + cls : '');
      valEl.textContent = v;
      grid.append(keyEl, valEl);
    });

    const preview = document.createElement('div');
    preview.className = 'rc-rainbow-preview';
    preview.setAttribute('aria-hidden', 'true');
    preview.style.backgroundImage = 'linear-gradient(135deg,' + doubleStops(RAINBOW_STYLES[rainbowState.style] || RAINBOW_STYLES.rgb) + ')';
    card.append(head, grid, preview);
    return {content: card, message: 'Rainbow: ' + (rainbowState.on ? 'on' : 'off') + ' (' + rainbowState.style + ', ' + rainbowState.scope + ', ' + rainbowState.speed + 's).'};
  };

  const runPanic = stealth => {
    const stopBtn = root.querySelector('#rc-music-stop');
    if (stopBtn) stopBtn.click();
    const musicPanel = root.querySelector('#rc-music-settings');
    if (musicPanel && (!musicPanel.hidden || musicPanel.matches(':popover-open'))) {
      root.querySelector('#rc-music-settings .music-heading button')?.click();
    }
    const aiRoot = document.querySelector('.rc-answer-host')?.shadowRoot;
    if (aiRoot) {
      const aiPanel = aiRoot.querySelector('#ai-panel');
      const aiOpen = aiPanel && (!aiPanel.hidden || aiPanel.matches(':popover-open'));
      if (aiOpen) {
        const aiClose = aiRoot.querySelector('#ai-close');
        const aiToggle = aiRoot.querySelector('#ai-toggle');
        if (aiClose) aiClose.click();
        else if (aiToggle) aiToggle.click();
      }
    }
    rainbowState.on = false;
    resetDeepBlur();
    syncRainbowChrome();
    runAction('theme:apply');
    closeCommand(false);
    togglePanel(false);
    if (stealth) {
      const dock = root.querySelector('.dock');
      if (dock) dock.hidden = true;
    }
    return {message: stealth ? 'Panic stealth: đã ẩn toàn bộ UI. Nhấn Alt+K hoặc Alt+C để mở lại.' : 'Panic: đã đóng toàn bộ bảng và tắt hiệu ứng.', silent: true};
  };

  const renderLsGrid = () => {
    const grid = document.createElement('div');
    grid.className = 'rc-cmd-ls-grid';
    const utilNames = new Set(['clear', 'close', 'history', 'help', 'ls', 'status', 'whoami', 'echo', 'tip']);
    const visibleCommands = commandRegistry.filter(c => !c.secret);
    visibleCommands.forEach(command => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'rc-cmd-ls-item' + (utilNames.has(command.name) ? ' is-util' : '');
      item.textContent = command.name;
      item.title = command.usage + ' — ' + command.description;
      item.addEventListener('click', () => {
        input.value = command.name + (command.args?.length || command.name === 'echo' ? ' ' : '');
        input.focus({preventScroll: true});
        updateAssist(true);
      });
      grid.append(item);
    });
    return {content: grid, message: visibleCommands.map(c => c.name).join('  ')};
  };

  const commandRegistry = Object.freeze([
    {name: 'help', group: 'shell', aliases: ['?', 'tro-giup', 'trogip'], args: ['theme', 'palette', 'tab', 'ocr', 'source', 'mode', 'size', 'status', 'ls', 'history', 'settings', 'assistant', 'music', 'updates', 'echo', 'whoami', 'tip', 'clear', 'close'], usage: 'help [lệnh]', description: 'Xem danh sách lệnh hoặc hướng dẫn chi tiết một lệnh.', examples: ['help', 'help ocr', 'help theme'], run: args => { const target = commandByName.get(normalize(args[0] || '')); if (args.length && target?.name === 'theme') return renderThemeHelp(); if (args.length && target) return renderCommandHelp(target); if (args.length) throw new Error('Không có lệnh “' + args[0] + '”. Gõ help để xem danh sách.'); return renderHelpList(); }},
    {name: 'status', group: 'shell', aliases: ['info', 'neofetch', 'stat'], args: [], usage: 'status', description: 'Hiển thị cấu hình hiện tại và bảng màu.', examples: ['status', 'info'], run: args => { if (args.length) throw new Error('Dùng: status.'); return renderStatusCard(); }},
    {name: 'ls', group: 'shell', aliases: ['commands', 'list'], args: [], usage: 'ls', description: 'Liệt kê nhanh các lệnh dạng lưới.', examples: ['ls'], run: args => { if (args.length) throw new Error('Dùng: ls.'); return renderLsGrid(); }},
    {name: 'tab', group: 'ui', aliases: ['section'], args: ['appearance', 'utilities', 'text', 'tos', 'license', 'theme', 'feat', 'ocr'], usage: 'tab appearance|utilities|text|license', description: 'Chuyển sang một nhóm cài đặt.', examples: ['tab appearance', 'tab text', 'tab license'], run: args => { const tab = tabNames[normalize(args.join('-')).replace(/\s+/g, '-')]; if (!tab) throw new Error('Tab không hợp lệ. Dùng appearance, utilities, text hoặc license.'); setTab(tab); syncCwd(); return 'Đã chuyển sang tab ' + tab + '.'; }},
    {name: 'theme', group: 'ui', aliases: ['preset', 'palette'], args: ['discord', 'default', 'dark', 'pink', 'green', 'sunset'], usage: 'theme discord|default|dark|pink|green|sunset', description: 'Áp dụng một bảng màu nhanh.', examples: ['theme discord', 'theme pink'], run: args => { const key = normalize(args.join('-')).replace(/\s+/g, '-'); const index = presetNames[key]; if (index === undefined) throw new Error('Bảng màu không hợp lệ. Dùng help theme để xem lựa chọn.'); clickExisting('[data-pre="' + index + '"]', 'Không tìm thấy bảng màu.'); return 'Đã áp dụng bảng màu ' + key + '.'; }},
    {name: 'mode', group: 'ui', aliases: ['theme-mode', 'che-do', 'chedo'], args: ['dark', 'light', 'auto'], usage: 'mode dark|light|auto', description: 'Đổi chế độ màu sáng, tối hoặc tự động.', examples: ['mode dark', 'mode auto'], run: args => { const key = normalize(args.join('-')).replace(/\s+/g, '-'); const mode = modeNames[key]; if (!mode) throw new Error('Chế độ không hợp lệ. Dùng dark, light hoặc auto.'); clickExisting('[data-theme-mode="' + mode + '"]', 'Không tìm thấy nút chế độ màu.'); return 'Đã chuyển chế độ màu sang ' + mode + '.'; }},
    {name: 'size', group: 'ui', aliases: ['resize', 'kich-thuoc', 'kichthuoc'], args: ['compact', 'default', 'wide'], usage: 'size compact|default|wide', description: 'Đổi nhanh kích thước bảng cài đặt.', examples: ['size compact', 'size wide'], run: args => { const key = normalize(args.join('-')).replace(/\s+/g, '-'); const index = sizeNames[key]; if (index === undefined) throw new Error('Kích thước không hợp lệ. Dùng compact, default hoặc wide.'); clickExisting('[data-size-preset="' + index + '"]', 'Không tìm thấy preset kích thước.'); return 'Đã đổi kích thước sang ' + (index === 0 ? 'compact' : index === 1 ? 'default' : 'wide') + '.'; }},
    {name: 'ocr', group: 'tools', aliases: [], args: ['on', 'off', 'scan', 'reset'], usage: 'ocr on|off|scan|reset', description: 'Bật, tắt, quét lại hoặc đặt lại OCR.', examples: ['ocr scan', 'ocr off'], run: args => { if (args.length !== 1) throw new Error('Dùng: ocr on, ocr off, ocr scan hoặc ocr reset.'); const action = normalize(args[0] || ''); if (action === 'on' || action === 'bat') { setToggle('wip', true); return 'Đã bật OCR tự động.'; } if (action === 'off' || action === 'tat') { setToggle('wip', false); return 'Đã tắt OCR tự động.'; } if (action === 'scan' || action === 'quet') { const pill = root.querySelector('#pill'); if (!pill) throw new Error('Không tìm thấy nút OCR.'); pill.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true})); return 'Đã quét ảnh mới nhất.'; } if (action === 'reset' || action === 'dat-lai' || action === 'datlai') { clickExisting('#rc-ocr-reset'); return 'Đã gửi yêu cầu đặt lại OCR.'; } throw new Error('Dùng: ocr on, ocr off, ocr scan hoặc ocr reset.'); }},
    {name: 'source', group: 'tools', aliases: ['source-first', 'nguon'], args: ['on', 'off'], usage: 'source on|off', description: 'Bật hoặc tắt ưu tiên văn bản gốc.', examples: ['source on', 'source off'], run: args => { if (args.length !== 1) throw new Error('Dùng: source on hoặc source off.'); const action = normalize(args[0] || ''); if (action === 'on' || action === 'bat') { setToggle('sourceFirst', true); return 'Đã bật văn bản gốc.'; } if (action === 'off' || action === 'tat') { setToggle('sourceFirst', false); return 'Đã tắt văn bản gốc.'; } throw new Error('Dùng: source on hoặc source off.'); }},
    {name: 'settings', group: 'ui', aliases: ['console', 'cai-dat', 'caidat'], args: [], usage: 'settings', description: 'Mở bảng cài đặt Ultimate RC.', examples: ['settings'], run: args => { if (args.length) throw new Error('Dùng: settings.'); togglePanel(true); return 'Đã mở bảng cài đặt.'; }},
    {name: 'assistant', group: 'tools', aliases: ['ai'], args: [], usage: 'assistant', description: 'Mở bảng trợ lý AI.', examples: ['assistant', 'ai'], run: args => { if (args.length) throw new Error('Dùng: assistant.'); togglePanel(true); const control = document.querySelector('.rc-answer-host')?.shadowRoot?.querySelector('#ai-toggle'); if (!control) throw new Error('Trợ lý AI chưa sẵn sàng.'); if (control.getAttribute('aria-expanded') !== 'true') control.click(); return {message: 'Đã mở bảng trợ lý AI.'}; }},
    {name: 'music', group: 'tools', aliases: ['nhac'], args: [], usage: 'music', description: 'Mở bảng nhạc.', examples: ['music'], run: args => { if (args.length) throw new Error('Dùng: music.'); togglePanel(true); runAction('music:open'); return {message: 'Đã mở bảng nhạc.'}; }},
    {name: 'updates', group: 'tools', aliases: ['update', 'cap-nhat', 'capnhat'], args: [], usage: 'updates', description: 'Mở kiểm tra cập nhật.', examples: ['updates'], run: args => { if (args.length) throw new Error('Dùng: updates.'); runAction('updates:open'); return 'Đang mở kiểm tra cập nhật.'; }},
    {name: 'history', group: 'shell', aliases: ['lich-su', 'lichsu'], args: [], usage: 'history', description: 'Hiện các lệnh gần đây trong phiên này.', examples: ['history'], run: args => { if (args.length) throw new Error('Dùng: history.'); return commandHistory.length > 1 ? commandHistory.slice(1).map((value, index) => (index + 1) + '. ' + value).join('\n') : 'Chưa có lệnh trước đó.'; }},
    {name: 'echo', group: 'shell', aliases: [], args: [], usage: 'echo <text>', description: 'In văn bản ra terminal.', examples: ['echo hello rc-sh'], run: args => args.join(' ') },
    {name: 'whoami', group: 'shell', aliases: ['id'], args: [], usage: 'whoami', description: 'Hiển thị phiên và trang hiện tại.', examples: ['whoami'], run: args => { if (args.length) throw new Error('Dùng: whoami.'); return 'rc@' + (location.hostname || 'edunext') + ' (' + getCwd() + ')'; }},
    {name: 'tip', group: 'shell', aliases: ['tips', 'meo'], args: [], usage: 'tip', description: 'Hiển thị một mẹo ngẫu nhiên.', examples: ['tip'], run: args => { if (args.length) throw new Error('Dùng: tip.'); const node = buildTipNode(); return {content: node, message: node.textContent}; }},
    {name: 'clear', group: 'shell', aliases: ['cls', 'xoa'], args: [], usage: 'clear', description: 'Xoá lịch sử hiển thị của bảng lệnh.', examples: ['clear', 'cls'], run: args => { if (args.length) throw new Error('Dùng: clear.'); transcript.replaceChildren(); return {message: 'Đã xoá lịch sử hiển thị.', silent: true}; }},
    {name: 'close', group: 'shell', aliases: ['esc', 'dong', 'exit', 'quit'], args: [], usage: 'close', description: 'Đóng bảng lệnh.', examples: ['close', 'exit'], run: args => { if (args.length) throw new Error('Dùng: close.'); return {message: 'Đã đóng bảng lệnh.', close: true}; }},
    {name: 'panic', secret: true, group: 'power', aliases: ['killall', 'kill', 'stealth', 'nuke'], args: ['--stealth'], usage: 'panic [--stealth]', description: 'Đóng khẩn cấp mọi bảng, dừng nhạc và tắt rainbow/blur.', examples: ['panic', 'panic --stealth'], run: args => { if (args.length > 1) throw new Error('Dùng: panic [--stealth].'); const flag = normalize(args[0] || ''); if (flag && flag !== '--stealth' && flag !== 'stealth' && flag !== '--hard') throw new Error('Cờ không hợp lệ. Dùng: panic hoặc panic --stealth.'); return runPanic(Boolean(flag)); }},
    {name: 'blur', secret: true, group: 'power', aliases: ['glass', 'backdrop'], args: ['status', 'preset', 'bg', 'glass', 'sat', 'bright', 'contrast', 'bubbles', 'page', 'off'], usage: 'blur status|preset|bg|glass|sat|bright|contrast|bubbles|page|off', description: 'Tuỳ chỉnh sâu độ mờ, bão hoà, tương phản và kính mờ.', examples: ['blur preset vapor', 'blur bg 45', 'blur off'], run: args => {
      if (!args.length) return renderBlurStatusCard();
      const sub = normalize(args[0]);
      if (sub === 'status') return renderBlurStatusCard();
      if (sub === 'off' || sub === 'reset') {
        resetDeepBlur();
        cfg.bgBlur = 0;
        cfg.glass = false;
        syncInputValue('bgBlur', 0);
        syncInputValue('glass', false);
        save();
        runAction('theme:apply');
        return 'Đã tắt deep blur và đặt lại kính mờ.';
      }
      if (sub === 'preset') {
        const name = normalize(args[1] || '');
        if (name === 'off' || name === 'reset') {
          resetDeepBlur();
          cfg.bgBlur = 0;
          cfg.glass = false;
          syncInputValue('bgBlur', 0);
          syncInputValue('glass', false);
          save();
          runAction('theme:apply');
          return 'Đã tắt preset blur.';
        }
        const preset = BLUR_PRESETS[name];
        if (!preset) throw new Error('Preset không hợp lệ. Dùng: frost, vapor, crystal, obsidian hoặc off.');
        cfg.bgBlur = preset.bgBlur;
        cfg.glass = preset.glass;
        cfg.glassBlur = preset.glassBlur;
        cfg.glassAlpha = preset.glassAlpha;
        deepBlur.sat = preset.sat;
        deepBlur.bright = preset.bright;
        deepBlur.contrast = preset.contrast;
        deepBlur.bubbles = preset.bubbles;
        deepBlur.page = preset.page;
        syncInputValue('bgBlur', cfg.bgBlur);
        syncInputValue('glass', cfg.glass);
        syncInputValue('glassBlur', cfg.glassBlur);
        syncInputValue('glassAlpha', cfg.glassAlpha);
        save();
        runAction('theme:apply');
        return 'Đã áp dụng blur preset ' + name + '.';
      }
      if (sub === 'bg') {
        if (args.length !== 2) throw new Error('Dùng: blur bg <0..80>.');
        cfg.bgBlur = clampNum(args[1], 0, 80, 'bgBlur');
        syncInputValue('bgBlur', cfg.bgBlur);
        save();
        runAction('theme:apply');
        return 'Đã đặt bgBlur = ' + cfg.bgBlur + 'px.';
      }
      if (sub === 'glass') {
        if (args.length < 2 || args.length > 3) throw new Error('Dùng: blur glass <0..80> [alpha 5..98].');
        cfg.glass = true;
        cfg.glassBlur = clampNum(args[1], 0, 80, 'glassBlur');
        if (args.length === 3) cfg.glassAlpha = clampNum(args[2], 5, 98, 'glassAlpha');
        syncInputValue('glass', true);
        syncInputValue('glassBlur', cfg.glassBlur);
        if (args.length === 3) syncInputValue('glassAlpha', cfg.glassAlpha);
        save();
        runAction('theme:apply');
        return 'Đã đặt glass = ' + cfg.glassBlur + 'px (alpha ' + cfg.glassAlpha + '%).';
      }
      if (sub === 'sat') {
        if (args.length !== 2) throw new Error('Dùng: blur sat <0..300>.');
        deepBlur.sat = clampNum(args[1], 0, 300, 'sat');
        runAction('theme:apply');
        return 'Đã đặt saturate = ' + deepBlur.sat + '%.';
      }
      if (sub === 'bright') {
        if (args.length !== 2) throw new Error('Dùng: blur bright <30..200>.');
        deepBlur.bright = clampNum(args[1], 30, 200, 'bright');
        runAction('theme:apply');
        return 'Đã đặt brightness = ' + deepBlur.bright + '%.';
      }
      if (sub === 'contrast') {
        if (args.length !== 2) throw new Error('Dùng: blur contrast <50..200>.');
        deepBlur.contrast = clampNum(args[1], 50, 200, 'contrast');
        runAction('theme:apply');
        return 'Đã đặt contrast = ' + deepBlur.contrast + '%.';
      }
      if (sub === 'bubbles') {
        if (args.length !== 2) throw new Error('Dùng: blur bubbles <0..40>.');
        deepBlur.bubbles = clampNum(args[1], 0, 40, 'bubbles');
        runAction('theme:apply');
        return 'Đã đặt bubble blur = ' + deepBlur.bubbles + 'px.';
      }
      if (sub === 'page') {
        if (args.length !== 2) throw new Error('Dùng: blur page <0..40>.');
        deepBlur.page = clampNum(args[1], 0, 40, 'page');
        runAction('theme:apply');
        return 'Đã đặt page blur = ' + deepBlur.page + 'px.';
      }
      throw new Error('Tham số không hợp lệ. Gõ help blur để xem cú pháp.');
    }},
    {name: 'rainbow', secret: true, group: 'power', aliases: ['rgb', 'prism', 'rave'], args: ['on', 'off', 'status', 'style', 'speed', 'scope', 'rgb', 'neon', 'pastel', 'cyber', 'aurora', 'accent', 'full', 'hyper'], usage: 'rainbow [on|off|status|style|speed|scope]', description: 'Bật theme gradient cầu vồng chuyển động.', examples: ['rainbow neon', 'rainbow scope full', 'rainbow off'], run: args => {
      if (!args.length) {
        rainbowState.on = !rainbowState.on;
        syncRainbowChrome();
        runAction('theme:apply');
        return rainbowState.on ? 'Đã bật rainbow (' + rainbowState.style + ', ' + rainbowState.scope + ', ' + rainbowState.speed + 's).' : 'Đã tắt rainbow.';
      }
      const sub = normalize(args[0]);
      if (sub === 'status') return renderRainbowStatusCard();
      if (sub === 'on' || sub === 'bat') {
        rainbowState.on = true;
        syncRainbowChrome();
        runAction('theme:apply');
        return 'Đã bật rainbow (' + rainbowState.style + ', ' + rainbowState.scope + ', ' + rainbowState.speed + 's).';
      }
      if (sub === 'off' || sub === 'tat') {
        rainbowState.on = false;
        syncRainbowChrome();
        runAction('theme:apply');
        return 'Đã tắt rainbow.';
      }
      if (sub === 'style') {
        const styleName = normalize(args[1] || '');
        if (!RAINBOW_STYLES[styleName]) throw new Error('Style không hợp lệ. Dùng: rgb, neon, pastel, cyber hoặc aurora.');
        rainbowState.style = styleName;
        rainbowState.on = true;
        syncRainbowChrome();
        runAction('theme:apply');
        return 'Đã bật rainbow style ' + styleName + '.';
      }
      if (RAINBOW_STYLES[sub]) {
        rainbowState.style = sub;
        rainbowState.on = true;
        syncRainbowChrome();
        runAction('theme:apply');
        return 'Đã bật rainbow style ' + sub + '.';
      }
      if (sub === 'speed') {
        if (args.length !== 2) throw new Error('Dùng: rainbow speed <0.2..15>.');
        const speedNum = Number(args[1]);
        if (!Number.isFinite(speedNum) || speedNum < 0.2 || speedNum > 15) {
          throw new Error('speed phải nằm trong khoảng 0.2–15.');
        }
        rainbowState.speed = Math.round(speedNum * 10) / 10;
        rainbowState.on = true;
        syncRainbowChrome();
        runAction('theme:apply');
        return 'Đã đặt tốc độ rainbow = ' + rainbowState.speed + 's.';
      }
      if (sub === 'scope') {
        const scopeName = normalize(args[1] || '');
        if (!['accent', 'full', 'hyper'].includes(scopeName)) throw new Error('Scope không hợp lệ. Dùng: accent, full hoặc hyper.');
        rainbowState.scope = scopeName;
        rainbowState.on = true;
        syncRainbowChrome();
        runAction('theme:apply');
        return 'Đã đặt phạm vi rainbow = ' + scopeName + '.';
      }
      if (['accent', 'full', 'hyper'].includes(sub)) {
        rainbowState.scope = sub;
        rainbowState.on = true;
        syncRainbowChrome();
        runAction('theme:apply');
        return 'Đã đặt phạm vi rainbow = ' + sub + '.';
      }
      throw new Error('Tham số không hợp lệ. Gõ help rainbow để xem cú pháp.');
    }},
  ]);

  const commandByName = new Map();
  commandRegistry.forEach(command => [command.name, ...command.aliases].forEach(alias => commandByName.set(normalize(alias), command)));

  // Autocomplete & ghost text
  const computeCompletions = raw => {
    const value = String(raw || '');
    const leadingTrimmed = value.trimStart();
    if (!leadingTrimmed) {
      return {matches: [], ghostSuffix: '', mode: 'none'};
    }
    const endsWithSpace = /\s$/.test(value);
    const tokens = leadingTrimmed.split(/\s+/);
    if (tokens.length === 1 && !endsWithSpace) {
      const term = normalize(tokens[0]);
      const matches = commandRegistry
        .filter(cmd => !cmd.secret && [cmd.name, ...cmd.aliases].some(alias => normalize(alias).startsWith(term)))
        .slice(0, 6)
        .map(cmd => ({
          insert: cmd.name + (cmd.args?.length ? ' ' : ''),
          label: cmd.name,
          desc: cmd.description,
          plain: cmd.name,
        }));
      const top = matches.find(m => m.plain.toLowerCase().startsWith(tokens[0].toLowerCase()));
      const ghostSuffix = top && top.plain.length > tokens[0].length ? top.plain.slice(tokens[0].length) : '';
      return {matches, ghostSuffix, mode: 'cmd'};
    }
    const cmd = commandByName.get(normalize(tokens[0]));
    if (!cmd || !cmd.args?.length) {
      return {matches: [], ghostSuffix: '', mode: 'arg'};
    }
    const argPrefixRaw = endsWithSpace ? '' : tokens[tokens.length - 1];
    const argTerm = normalize(argPrefixRaw);
    const prefixBeforeArg = endsWithSpace ? value : value.slice(0, value.length - argPrefixRaw.length);
    const matches = cmd.args
      .filter(arg => !argTerm || normalize(arg).startsWith(argTerm))
      .slice(0, 6)
      .map(arg => ({
        insert: prefixBeforeArg + arg,
        label: cmd.name + ' ' + arg,
        desc: 'tham số',
        plain: arg,
      }));
    const top = matches.find(m => m.plain.toLowerCase().startsWith(argPrefixRaw.toLowerCase()));
    const ghostSuffix = argPrefixRaw && top && top.plain.length > argPrefixRaw.length ? top.plain.slice(argPrefixRaw.length) : '';
    return {matches, ghostSuffix, mode: 'arg'};
  };

  const renderSuggestions = (showDock = false) => {
    suggestions.replaceChildren();
    if (!showDock || !currentMatches.length) {
      suggestions.hidden = true;
      return;
    }
    currentMatches.forEach((match, index) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'rc-command-suggestion' + (index === activeSuggestion ? ' is-active' : '');
      const usage = document.createElement('code');
      usage.textContent = match.label;
      const desc = document.createElement('span');
      desc.textContent = match.desc;
      button.append(usage, desc);
      button.addEventListener('click', () => {
        input.value = match.insert;
        input.focus({preventScroll: true});
        updateAssist(match.insert.endsWith(' '));
      });
      item.append(button);
      suggestions.append(item);
    });
    suggestions.hidden = false;
  };

  const updateAssist = (showDock = false) => {
    const {matches, ghostSuffix: suffix} = computeCompletions(input.value);
    currentMatches = matches;
    activeSuggestion = -1;
    currentGhostSuffix = suffix;
    ghostPrefix.textContent = input.value;
    ghostSuffix.textContent = suffix;
    renderSuggestions(showDock && matches.length > 0);
  };

  const clearAssist = () => {
    currentMatches = [];
    activeSuggestion = -1;
    currentGhostSuffix = '';
    ghostPrefix.textContent = '';
    ghostSuffix.textContent = '';
    suggestions.replaceChildren();
    suggestions.hidden = true;
  };

  // Split chained commands on `;` or `&&`
  const parseChain = raw => {
    const segments = [];
    let current = '';
    let opBefore = null;
    for (let i = 0; i < raw.length; i++) {
      if (raw[i] === '&' && raw[i + 1] === '&') {
        const cmd = current.trim();
        if (cmd) segments.push({cmd, opBefore});
        current = '';
        opBefore = '&&';
        i++;
      } else if (raw[i] === ';') {
        const cmd = current.trim();
        if (cmd) segments.push({cmd, opBefore});
        current = '';
        opBefore = ';';
      } else {
        current += raw[i];
      }
    }
    const tail = current.trim();
    if (tail) segments.push({cmd: tail, opBefore});
    return segments;
  };

  const executeSingle = segment => {
    const trimmed = String(segment || '').trim();
    if (!trimmed) return {ok: true, close: false};
    appendEcho(trimmed);
    const parts = trimmed.split(/\s+/);
    const command = commandByName.get(normalize(parts[0]));
    if (!command) {
      const message = 'Không nhận ra lệnh “' + parts[0] + '”. Gõ help để xem danh sách.';
      appendLine('error', message);
      status.textContent = message;
      setExitCode(127);
      return {ok: false, close: false};
    }
    try {
      const result = command.run(parts.slice(1));
      const message = typeof result === 'string' ? result : result?.message || 'Đã chạy lệnh.';
      if (result?.content instanceof Node) appendLine('output', result.content);
      else if (message && !result?.silent) appendLine('output', message);
      status.textContent = message;
      setExitCode(0);
      syncCwd();
      if (result?.close) {
        closeCommand();
        return {ok: true, close: true};
      }
      return {ok: true, close: false};
    } catch (error) {
      const message = error?.message || String(error);
      appendLine('error', message);
      status.textContent = message;
      setExitCode(1);
      return {ok: false, close: false};
    }
  };

  const execute = raw => {
    const trimmed = String(raw || '').trim();
    if (!trimmed) { status.textContent = 'Nhập lệnh hoặc gõ help.'; return; }
    commandHistory = [trimmed, ...commandHistory.filter(item => item !== trimmed)].slice(0, 25);
    historyIndex = -1;
    historyDraft = '';
    const segments = parseChain(trimmed);
    let lastOk = true;
    for (const seg of segments) {
      if (seg.opBefore === '&&' && !lastOk) break;
      executedCount++;
      syncCmdCount();
      const outcome = executeSingle(seg.cmd);
      lastOk = outcome.ok;
      if (outcome.close) break;
    }
  };

  const restoreDock = () => {
    const dock = root.querySelector('.dock');
    if (dock && dock.hidden) dock.hidden = false;
  };

  const openCommand = () => {
    restoreDock();
    if (!panel.classList.contains('open')) togglePanel(true);
    commandPanel.hidden = false;
    const bannerTip = transcript.querySelector('.rc-command-banner .rc-cmd-tip');
    if (bannerTip) bannerTip.replaceWith(buildTipNode());
    syncCwd();
    positionCommand();
    if (!commandPanel.matches(':popover-open')) commandPanel.showPopover();
    commandToggle.setAttribute('aria-expanded', 'true');
    updateAssist(false);
    input.focus({preventScroll: true});
    input.select();
  };

  commandToggle.addEventListener('click', () => (commandPanel.matches(':popover-open') ? closeCommand() : openCommand()));
  close.addEventListener('click', () => closeCommand());

  // Click empty area of transcript to focus prompt (preserve text selection & buttons).
  transcript.addEventListener('click', event => {
    if (event.target.closest('button, a, input, select')) return;
    const sel = window.getSelection?.();
    if (sel && String(sel).trim().length > 0) return;
    input.focus({preventScroll: true});
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    const value = input.value;
    input.value = '';
    clearAssist();
    execute(value);
  });

  input.addEventListener('input', () => {
    historyIndex = -1;
    updateAssist(Boolean(input.value.trim()));
  });

  input.addEventListener('keydown', event => {
    if (event.key === 'Tab') {
      event.preventDefault();
      if (!input.value.trim()) {
        currentMatches = commandRegistry.slice(0, 6).map(cmd => ({
          insert: cmd.name + (cmd.args?.length ? ' ' : ''),
          label: cmd.name,
          desc: cmd.description,
          plain: cmd.name,
        }));
      } else if (!currentMatches.length) {
        const result = computeCompletions(input.value);
        currentMatches = result.matches;
      }
      if (!currentMatches.length) return;
      if (currentMatches.length === 1) {
        input.value = currentMatches[0].insert;
        updateAssist(currentMatches[0].insert.endsWith(' '));
        return;
      }
      const delta = event.shiftKey ? -1 : 1;
      activeSuggestion = activeSuggestion < 0
        ? (event.shiftKey ? currentMatches.length - 1 : 0)
        : (activeSuggestion + delta + currentMatches.length) % currentMatches.length;
      const chosen = currentMatches[activeSuggestion];
      input.value = chosen.insert;
      ghostPrefix.textContent = input.value;
      ghostSuffix.textContent = '';
      currentGhostSuffix = '';
      renderSuggestions(true);
      return;
    }

    if (event.key === 'ArrowRight' && currentGhostSuffix && input.selectionStart === input.value.length && input.selectionEnd === input.value.length) {
      event.preventDefault();
      input.value += currentGhostSuffix;
      updateAssist(true);
      return;
    }

    if (event.ctrlKey && !event.altKey && !event.metaKey) {
      const lower = event.key.toLowerCase();
      if (lower === 'l') {
        event.preventDefault();
        transcript.replaceChildren();
        setExitCode(0);
        status.textContent = 'Đã xoá lịch sử hiển thị.';
        return;
      }
      if (lower === 'c' && input.selectionStart === input.selectionEnd) {
        event.preventDefault();
        appendEcho(input.value, true);
        input.value = '';
        historyIndex = -1;
        historyDraft = '';
        clearAssist();
        setExitCode(130);
        status.textContent = 'Đã huỷ lệnh (^C).';
        return;
      }
      if (lower === 'u') {
        event.preventDefault();
        const pos = input.selectionStart ?? input.value.length;
        input.value = input.value.slice(pos);
        input.setSelectionRange(0, 0);
        updateAssist(Boolean(input.value.trim()));
        return;
      }
    }

    if (event.key === 'ArrowUp' && commandHistory.length) {
      event.preventDefault();
      if (historyIndex === -1) historyDraft = input.value;
      historyIndex = Math.min(commandHistory.length - 1, historyIndex + 1);
      input.value = commandHistory[historyIndex];
      updateAssist(false);
    } else if (event.key === 'ArrowDown' && historyIndex >= 0) {
      event.preventDefault();
      historyIndex--;
      input.value = historyIndex >= 0 ? commandHistory[historyIndex] : historyDraft;
      updateAssist(false);
    }
  });

  window.addEventListener('keydown', event => {
    if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyK') {
      event.preventDefault();
      if (commandPanel.matches(':popover-open')) closeCommand();
      else openCommand();
    } else if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyC') {
      restoreDock();
    } else if (event.key === 'Escape' && commandPanel.matches(':popover-open')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      closeCommand();
    }
  }, true);

  const tablist = root.querySelector('.tabs');
  if (tablist) {
    new MutationObserver(syncCwd).observe(tablist, {subtree: true, attributes: true, attributeFilter: ['aria-selected']});
  }
  new ResizeObserver(positionCommand).observe(panel);
  panel.addEventListener('animationend', positionCommand);
  panel.addEventListener('transitionend', positionCommand);
  new MutationObserver(positionCommand).observe(panel, {attributes: true, attributeFilter: ['class', 'style']});
  window.addEventListener('resize', positionCommand);
  syncCwd();
  positionCommand();
}
