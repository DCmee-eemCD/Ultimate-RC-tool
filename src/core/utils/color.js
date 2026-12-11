// Pure color conversion and image palette helpers shared by core and features.

export function textColorFor(bg) {
  const m = /^#([0-9a-f]{6})$/i.exec(bg || '');
  if (!m) return '';
  const n = parseInt(m[1], 16);
  const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum < 140 ? '#ffffff' : '#1f2937';
}

export function hexToRgb(h) {
  const m = /^#([0-9a-f]{6})$/i.exec(h || '');
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  if (!A || !B) return a;
  return '#' + A.map((v, i) => Math.round(v * (1 - t) + B[i] * t).toString(16).padStart(2, '0')).join('');
}

export function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}

export function hsl2hex(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(1, s));
  l = Math.max(0, Math.min(1, l));
  const k = n => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join('');
}

export function paletteFromPixels(px) {
  const bins = new Map();
  let lumSum = 0, n = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 128) continue;
    const r = px[i], g = px[i + 1], b = px[i + 2];
    lumSum += 0.299 * r + 0.587 * g + 0.114 * b;
    n++;
    const key = (r >> 4) << 8 | (g >> 4) << 4 | (b >> 4);
    const e = bins.get(key) || {c: 0, r: 0, g: 0, b: 0};
    e.c++; e.r += r; e.g += g; e.b += b;
    bins.set(key, e);
  }
  if (!n) return null;
  let dom = null, acc = null, domC = -1, accScore = -1;
  bins.forEach(e => {
    const [h, s, l] = rgb2hsl(e.r / e.c, e.g / e.c, e.b / e.c);
    e.h = h; e.s = s; e.l = l;
    if (e.c > domC) { domC = e.c; dom = e; }
    const sc = e.c * s * (1 - Math.abs(2 * l - 1) * 0.8);
    if (s > 0.15 && sc > accScore) { accScore = sc; acc = e; }
  });
  const light = lumSum / n / 255 > 0.5;
  const base = dom, ac = acc || dom;
  const H = base.h, S = Math.min(0.75, Math.max(0.25, base.s));
  const pH = ac.h, pS = Math.min(0.85, Math.max(0.5, ac.s));
  if (light) {
    return {
      primary: hsl2hex(pH, pS, 0.45),
      userBubble: hsl2hex(pH, pS * 0.8, 0.88),
      botBubble: hsl2hex(H, S * 0.35, 0.98),
      msgBg: hsl2hex(H, S * 0.5, 0.94),
      chatBg: hsl2hex(H, S * 0.7, 0.32),
      panelBg: hsl2hex(H, S * 0.55, 0.86),
      pageBg: hsl2hex(H, S * 0.6, 0.78),
    };
  }
  return {
    primary: hsl2hex(pH, pS, 0.62),
    userBubble: hsl2hex(pH, pS * 0.6, 0.28),
    botBubble: hsl2hex(H, S * 0.5, 0.19),
    msgBg: hsl2hex(H, S * 0.5, 0.13),
    chatBg: hsl2hex(H, S * 0.55, 0.38),
    panelBg: hsl2hex(H, S * 0.5, 0.16),
    pageBg: hsl2hex(H, S * 0.55, 0.09),
  };
}
