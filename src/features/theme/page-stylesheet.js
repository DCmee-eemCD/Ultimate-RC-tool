// CSP-safe adopted stylesheet generator for EduNext chat, sidebar, MUI/AntD, and glass mode.
import {cfg} from '../../core/config/config.js';
import {textColorFor, hexToRgb, mix} from '../../core/utils/color.js';
import {runHook} from '../../core/actions/registry.js';
import {effectiveThemeMode, syncThemeMode, applyDashboardTheme} from './palette-mode.js';
import {bgSrc, bgVid, autoThemeFrom} from './wallpaper.js';

let styleEl = null;

export function applyTheme() {
  syncThemeMode();
  applyDashboardTheme();

  const host = document.head || document.documentElement;
  if (!host) {
    document.addEventListener('DOMContentLoaded', applyTheme, {once: true});
    return;
  }
  if (!styleEl || !styleEl.isConnected) {
    styleEl = document.getElementById('rc-kit-style') || document.createElement('style');
    styleEl.id = 'rc-kit-style';
    host.appendChild(styleEl);
  }

  const p = cfg.primary;
  const u = cfg.userBubble;
  const b = cfg.botBubble;
  const bg = cfg.chatBg;
  const mb = cfg.msgBg;
  const uc = textColorFor(u);
  const bc = textColorFor(b);
  const font = cfg.fontFamily ? cfg.fontFamily.replace(/["';<>{}]/g, '') : '';
  const imgRaw = bgSrc(cfg.bgImage || '', applyTheme);
  const img = imgRaw.replace(/['"\\]/g, '');
  if (imgRaw && cfg.autoTheme) setTimeout(() => autoThemeFrom(imgRaw, false, applyTheme), 0);
  const metaColor = textColorFor(mb) === '#ffffff' ? '#cbd5e1' : '#6b7280';

  const extraCss = runHook('theme:pageCss').filter(Boolean).join('\n');

  let css = `
            :root { color-scheme:${effectiveThemeMode()}; }
            .chat-messages, .message-container, .message-container *:not(canvas):not(button),
            .w-md-editor-text-input { -webkit-user-select:text !important; user-select:text !important; }
${extraCss}`;

  if (p) {
    css += `
            .w-header-new-btn, .ant-btn-primary, .ant-btn-color-primary.ant-btn-variant-solid,
            .w-send-btn:not([disabled]) { background-color:${p} !important; border-color:${p} !important; }
            .chat-window a, .chat-popup a { color:${textColorFor(mb) === '#ffffff' ? mix(p, '#ffffff', 0.5) : p} !important; }`;
  }

  if (u) {
    css += `
            .message-container.message-user { background:${u} !important; ${uc ? `color:${uc} !important;` : ''} }
            .message-container.message-user :is(p, span, li, td, th, strong, em, code, a) { background:transparent !important; ${uc ? `color:${uc} !important;` : ''} }`;
  }
  if (b) {
    css += `
            .message-container.message-assistant { background:${b} !important; ${bc ? `color:${bc} !important;` : ''} }`;
  }

  if (bg) css += `.chat-window, .chat-popup { background-color:${bg} !important; }`;

  if (img) {
    css += `.chat-body, .chat-content, .chat-window { background:transparent !important; }`;
    if (cfg.bgBlur > 0) {
      css += `
                    .chat-popup::before { content:''; position:absolute; inset:-30px; z-index:0; pointer-events:none;
                        background:url('${img}') center/cover no-repeat; filter:blur(${cfg.bgBlur}px);
                        clip-path:inset(30px); }
                    .chat-popup > .chat-window { position:relative; z-index:1; }`;
    } else {
      css += `.chat-popup { background-image:url('${img}') !important; background-size:cover !important; background-position:center !important; }`;
    }
  } else if (mb) {
    css += `.chat-body, .chat-content { background-color:${mb} !important; }`;
  }

  if (img && cfg.bgImage && bgVid[cfg.bgImage]) {
    const vb = Math.max(0, +cfg.bgBlur || 0);
    css += `
            .rc-bgvid { position:absolute; inset:${cfg.glass ? -vb * 2 : 0}px; width:calc(100% + ${cfg.glass ? vb * 4 : 0}px); height:calc(100% + ${cfg.glass ? vb * 4 : 0}px);
                object-fit:cover; pointer-events:none; border-radius:inherit; ${vb ? `filter:blur(${vb}px);` : ''} z-index:${cfg.glass ? -1 : 0}; }
            .chat-popup > .chat-window { position:relative; z-index:1; }`;
  }

  css += `.message-timestamp, .message-meta-row { color:${metaColor} !important; opacity:1 !important; }`;

  css += `
            .message-container p, .message-container li, .message-container td, .message-container th,
            .rc-ocr-body, .w-chat-input textarea {
                font-size:${cfg.fontSize}px !important;
                ${font ? `font-family:${font}, sans-serif !important;` : ''}
            }`;

  const panel = cfg.panelBg;
  const pgBg = cfg.pageBg;
  const pc = textColorFor(panel) || '#1f2937';
  const pgc = textColorFor(pgBg) || '#1f2937';
  const pt = textColorFor(p) || '#ffffff';
  const panel2 = mix(panel, pc, 0.05);
  const line = mix(panel, pc, 0.18);
  const faint = mix(panel, pc, 0.55);
  const pgFaint = mix(pgBg, pgc, 0.55);
  const pgPanel = mix(pgBg, pgc, 0.04);
  const actBg = mix(panel, p, 0.14);
  const disBtn = mix(panel, p, 0.45);

  css += `
            html body .w-actions-dropdown.ant-dropdown-menu { background:${panel} !important; color:${pc} !important; }
            html body .w-actions-dropdown .ant-dropdown-menu-item,
            html body .w-actions-dropdown .ant-dropdown-menu-item :is(span, a, svg) { color:${pc} !important; }
            html body .w-actions-dropdown .ant-dropdown-menu-item-group-title,
            html body .w-actions-dropdown .ant-dropdown-menu-item-disabled,
            html body .w-actions-dropdown .ant-dropdown-menu-item-disabled :is(span, a, svg) { color:${mix(panel, pc, 0.72)} !important; }
            html body .w-actions-dropdown .ant-dropdown-menu-item:not(.ant-dropdown-menu-item-disabled):is(:hover, :focus-visible, .ant-dropdown-menu-item-active) { background:${line} !important; }
        `;

  const accTxt = pc === '#ffffff' ? mix(p, '#ffffff', 0.55) : mix(p, '#000000', 0.25);
  const TEXT = ':where(*:not(svg):not(svg *))';

  css += `
            .chat-overlay { background-color:${pgBg} !important; }
            #lesson-sidebar, .w-chat-header, .chat-footer, .w-chat-input { background-color:${panel} !important; border-color:${line} !important; }
            .w-chat-input__card, .w-chat-input__intent-panel { background-color:${panel2} !important; border-color:${line} !important; }
            .w-chat-input .exercise-intent-column__item { background:transparent !important; border-color:transparent !important; }
            .w-chat-input .exercise-intent-column__button { background:var(--intent-background, #e8efff) !important; border-color:transparent !important; }
            .w-chat-input .exercise-intent-column__button,
            .w-chat-input .exercise-intent-column__button :is(span, svg) { color:var(--intent-color, #2563eb) !important; }
            .w-chat-input .exercise-intent-column__item:not(:disabled):is(:hover, :focus-visible, .is-active, [aria-pressed="true"]) { background:${actBg} !important; border-color:${p} !important; }
            .w-chat-input .exercise-intent-column__item:focus-visible { outline:2px solid ${p} !important; outline-offset:2px; }
            .w-chat-input .exercise-intent-column__item:disabled { opacity:0.5; }
            .w-lesson-item, .w-sidebar-btn, .w-filter-badge, .w-chat-input__tabs, .w-chat-header__tools,
            .message-font-size-button { background-color:${panel2} !important; border-color:${line} !important; }
            .w-lesson-item__index { background-color:${line} !important; }
            :where(.w-chat-header, .chat-footer, .w-chat-input) ${TEXT} { color:${pc} !important; }
            #lesson-sidebar *:not(svg):not(svg *) { color:${pc} !important; }
            #lesson-sidebar > div:first-child { background-color:${panel} !important; border-color:${line} !important; }
            #lesson-sidebar [class*="bg-gray"], #lesson-sidebar [class*="bg-white"] { background-color:${panel2} !important; border-color:${line} !important; }
            .chat-disclaimer, .chat-footer-meta, .chat-context-path { color:${faint} !important; }
            .w-chat-input textarea::placeholder { color:${faint} !important; opacity:1 !important; }
            .w-header-new-btn, .w-send-btn:not([disabled]), .w-segment--active,
            #lesson-sidebar .w-lesson-item--active .w-lesson-item__index,
            .ant-btn-primary, .ant-btn-color-primary.ant-btn-variant-solid
                { background-color:${p} !important; border-color:${p} !important; color:${pt} !important; }
            .w-send-btn[disabled] { background-color:${disBtn} !important; border-color:${disBtn} !important; color:${pt} !important; }
            #lesson-sidebar .w-lesson-item--active { background-color:${actBg} !important; border-color:${p} !important; }
            .w-chat-input__card:focus-within { border-color:${p} !important; }`;

  if (cfg.siteWide) {
    const rgb = (hexToRgb(p) || [37, 99, 235]).join(',');
    css += `
            :root { --bs-primary:${p}; --bs-primary-rgb:${rgb}; }
            html body .prj-header__title,
            html body .MuiTypography-root { color:${pgc} !important; }
            html body .prj-header__subtitle { color:${pgFaint} !important; }
            html body .MuiBox-root:has(.MuiPaper-root) { background-color:${pgBg} !important; color:${pgc} !important; }
            html body .MuiPaper-root .MuiTypography-root,
            html body .MuiPaper-root .MuiTableCell-root { color:${pc} !important; }
            html body .MuiTableCell-head,
            html body .table-header { background-color:${panel2} !important; color:${pc} !important; border-color:${line} !important; }
            html body :is(.MuiTableCell-head, .table-header) .MuiTypography-root { color:${pc} !important; }
            html body .MuiMenu-paper,
            html body .MuiMenu-paper :is(.MuiMenuItem-root, .MuiTypography-root, .MuiListItemText-root, .MuiListItemIcon-root),
            html body .MuiMenu-paper .MuiMenuItem-root :is(span, b, strong, a, svg) { color:${pc} !important; }
            html body .MuiMenu-paper .MuiMenuItem-root:not(.Mui-disabled):is(:hover, :focus-visible, .Mui-focusVisible, .Mui-selected) { background:${actBg} !important; }
            html body .MuiMenu-paper :is(hr, .MuiDivider-root) { border-color:${line} !important; }
            html, body { background-color:${pgBg} !important; color:${pgc} !important; }
            .left-navigation { box-shadow:none !important; background-color:${pgBg} !important; border-color:${line} !important; }
            html body .left-navigation .ps-menu-button,
            html body .left-navigation .ps-menu-button :is(span, a, svg) { color:${pgc} !important; }
            html body .left-navigation .ps-menu-button:is(:hover, :focus-visible, [aria-expanded="true"]),
            html body .left-navigation .ps-menu-button:is(:hover, :focus-visible, [aria-expanded="true"]) :is(span, a, svg) { color:${pgc} !important; }
            html body .left-navigation .ps-menu-button:is(:hover, :focus-visible, [aria-expanded="true"]) { background:${mix(pgBg, p, 0.18)} !important; }
            .cl-card, .cl-semester-nav, .cl-toolbar__search-input, .cl-header__right button,
            .MuiPaper-root, .dropdown-menu, .modal-content, .ant-modal-content, .ant-card, .ant-dropdown-menu
                { background:${panel} !important; background-color:${panel} !important; border-color:${line} !important; }
            .cl-card__footer, .MuiTabs-root.edu-tabs-header, .cl-card__arrow, .cl-card__badge, .cl-card__chat-btn
                { background-color:${panel2} !important; border-color:${line} !important; }
            .MuiTabs-indicator { background-color:${panel} !important; }
            .homepage-left-container { background-color:${pgPanel} !important; }
            .cl-semester-nav__header { background-color:${panel} !important; border-color:${line} !important; }
            .cl-semester-nav__count { background:${panel2} !important; color:${faint} !important; }
            .cl-header__right button, .cl-header__right button * { color:${pc} !important; }
            html body .homepage-left-container .edu-tabs .edu-tabs-header.MuiTabs-root .MuiTabs-indicator
                { background:${panel} !important; background-color:${panel} !important; }
            html body .homepage-left-container .edu-tabs .edu-tabs-header.MuiTabs-root .MuiTab-root { color:${faint} !important; }
            html body .homepage-left-container .edu-tabs .edu-tabs-header.MuiTabs-root .MuiTab-root.Mui-selected { color:${pc} !important; }
            .cl-notice { background-color:${actBg} !important; border-color:${line} !important; color:${accTxt} !important; }
            .cl-card__icon { background-color:${actBg} !important; color:${accTxt} !important; }
            .cl-semester-nav__item--active { background:${p} !important; }
            .cl-semester-nav__item--active, .cl-semester-nav__item--active * { color:${pt} !important; }
            :where(.cl-card, .cl-semester-nav, .cl-header__right button, .MuiTabs-root) ${TEXT} { color:${pc} !important; }
            :where(.cl-header, .cl-toolbar) ${TEXT} { color:${pgc} !important; }
            .cl-header__greeting { color:${pgFaint} !important; }
            .cl-semester-nav__group-title, .cl-card__meta, .MuiTab-root:not(.Mui-selected) { color:${faint} !important; }
            .cl-notice, .cl-notice * { color:${accTxt} !important; }
            .cl-card__icon, .cl-card__icon * { color:${accTxt} !important; }
            .cl-toolbar__search-input::placeholder { color:${faint} !important; }`;
  }

  if (cfg.glass && img) {
    const A = Math.min(0.95, Math.max(0.1, (+cfg.glassAlpha || 55) / 100));
    const BL = Math.max(0, +cfg.glassBlur || 0);
    const rgba = (hex, a) => 'rgba(' + (hexToRgb(hex) || [255, 255, 255]).join(',') + ',' + a.toFixed(2) + ')';
    const outer = rgba(panel, A);
    const inner = rgba(panel2, Math.min(0.95, A + 0.12));
    const bub = hex => rgba(hex, Math.min(0.95, A + 0.2));
    const blurCss = `backdrop-filter:blur(${BL}px) saturate(1.3) !important; -webkit-backdrop-filter:blur(${BL}px) saturate(1.3) !important;`;
    const bb = Math.max(0, +cfg.bgBlur || 0);
    css += `
            html body .chat-overlay { background:#000 !important; isolation:isolate; overflow:hidden; }
            html body .chat-overlay::before { content:''; position:absolute; inset:${-bb * 2}px; z-index:-1; pointer-events:none;
                background:url('${img}') center/cover no-repeat; ${bb ? `filter:blur(${bb}px);` : ''} }
            html body .chat-popup, html body #lesson-sidebar
                { background:${outer} !important; background-image:none !important; ${blurCss} }
            html body .chat-popup::before { content:none !important; display:none !important; }
            html body .chat-window, html body .chat-body, html body .chat-content, html body .chat-messages { background:transparent !important; }
            html body #lesson-sidebar > div:first-child, html body .w-chat-header, html body .chat-footer, html body .w-chat-input
                { background:${rgba(panel, Math.max(0.1, A - 0.2))} !important; }
            html body .w-chat-input__card, html body .w-chat-input__intent-panel, html body .w-lesson-item, html body .w-sidebar-btn, html body .w-filter-badge, html body .w-chat-input__tabs,
            html body .w-chat-header__tools
                { background:${inner} !important; }
            html body .message-container.message-user { background:${bub(u)} !important; }
            html body .message-container.message-assistant { background:${bub(b)} !important; }
            html body .dropdown-menu, html body .modal-content, html body .ant-modal-content, html body .ant-dropdown-menu, html body .MuiPaper-root, html body .ant-card
                { background:${panel} !important; backdrop-filter:none !important; -webkit-backdrop-filter:none !important; }
            html body .w-header-new-btn, html body .w-send-btn:not([disabled]), html body .w-segment--active
                { background-color:${p} !important; }
            html body #lesson-sidebar .w-lesson-item--active { background-color:${actBg} !important; }`;
  }

  const afterCss = runHook('theme:pageCssAfter').filter(Boolean).join('\n');
  if (afterCss) css += '\n' + afterCss;

  // Publish once to legacy style element, then exclusively via adopted stylesheet.
  if (!RC.themeSheet) styleEl.textContent = css;
  if (!RC.themeSheet) {
    RC.themeSheet = new CSSStyleSheet();
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, RC.themeSheet];
  }
  RC.themeSheet.replaceSync(css);
  styleEl.media = 'not all';
}
