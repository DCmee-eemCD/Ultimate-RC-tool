// Theme presets, Discord light palette, and editable color swatch metadata.

export const DISCORD_LIGHT = {
  primary: '#50565f',
  userBubble: '#e3e5e8',
  botBubble: '#f8f9f9',
  msgBg: '#f8f9f9',
  chatBg: '#c8ccd0',
  panelBg: '#e3e5e8',
  pageBg: '#f8f9f9',
};

export const DISCORD_DARK = {
  primary: '#40444b',
  userBubble: '#40444b',
  botBubble: '#2f3136',
  msgBg: '#2f3136',
  chatBg: '#292b2f',
  panelBg: '#292b2f',
  pageBg: '#202225',
};

export function isDiscordPalette(palette) {
  return Boolean(
    palette && Object.entries(DISCORD_DARK).every(([key, value]) => palette[key]?.toLowerCase() === value)
  );
}

export const COLOR_KEYS = [
  ['dashboardBg', 'Nền bảng điều khiển'],
  ['consolePrimary', 'Màu chính · bảng điều khiển'],
  ['consoleSecondary', 'Màu phụ · bảng điều khiển'],
  ['primary', 'Màu chủ đạo'],
  ['userBubble', 'Tin của bạn'],
  ['botBubble', 'Tin của bot'],
  ['msgBg', 'Nền tin nhắn'],
  ['chatBg', 'Viền khung chat'],
  ['panelBg', 'Nền panel'],
  ['pageBg', 'Nền trang'],
];

export const PRESETS = [
  {n: 'Discord', c: {...DISCORD_DARK}},
  {n: 'Mặc định', c: {primary: '#2563eb', userBubble: '#dbeafe', botBubble: '#ffffff', msgBg: '#ffffff', chatBg: '#f8fafc', panelBg: '#ffffff', pageBg: '#ffffff'}},
  {n: 'Tím', c: {primary: '#6366f1', userBubble: '#312e81', botBubble: '#1e293b', msgBg: '#0f172a', chatBg: '#334155', panelBg: '#1e293b', pageBg: '#0b1120'}},
  {n: 'Hồng', c: {primary: '#db2777', userBubble: '#fce7f3', botBubble: '#fdf2f8', msgBg: '#fff1f7', chatBg: '#9d174d', panelBg: '#fbcfe8', pageBg: '#f9a8d4'}},
  {n: 'Rừng', c: {primary: '#16a34a', userBubble: '#dcfce7', botBubble: '#f0fdf4', msgBg: '#f7fee7', chatBg: '#14532d', panelBg: '#d1fae5', pageBg: '#a7f3d0'}},
  {n: 'Hoàng hôn', c: {primary: '#ea580c', userBubble: '#ffedd5', botBubble: '#fff7ed', msgBg: '#fffbeb', chatBg: '#7c2d12', panelBg: '#fed7aa', pageBg: '#fdba74'}},
];
