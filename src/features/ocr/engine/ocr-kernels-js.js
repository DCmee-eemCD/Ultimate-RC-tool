// Pure JavaScript pixel/figure/strip kernels — exact fallback for Rust WASM kernels
// and direct parity reference for src/core/wasm/tests/rust-parity.cjs.

export function jsPreprocessPixels(px) {
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) lut[v] = Math.round(255 * Math.pow(v / 255, 8));
  for (let i = 0; i < px.length; i += 4) {
    px[i] = px[i + 1] = px[i + 2] = lut[Math.round(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2])];
  }
}

export function jsExtractFigures(px, W, H, covered, orig, scale, T) {
  const inkMap = new Uint8Array(W * H);
  for (let i = 0, j = 0, n = W * H; j < n; i += 4, j++) {
    const r = px[i], g = px[i + 1], b = px[i + 2];
    const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
    const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
    inkMap[j] = (mn < 238 || mx - mn > 20) ? 1 : 0;
  }
  const ink = i => inkMap[i >> 2];
  if (T) T.push(performance.now());
  const colInk = new Uint32Array(W);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ink((y * W + x) * 4)) colInk[x]++;
  const skipCol = x => colInk[x] > H * 0.6;
  const rowInk = new Uint32Array(H);
  for (let y = 0; y < H; y++) {
    if (covered[y]) continue;
    let n = 0;
    for (let x = 0; x < W; x++) if (!skipCol(x) && ink((y * W + x) * 4)) n++;
    rowInk[y] = n;
  }
  const regions = [];
  let cur = null;
  for (let y = 0; y < H; y++) {
    if (rowInk[y] > 0) {
      if (cur && y - cur.y1 <= 10) cur.y1 = y;
      else { cur = {y0: y, y1: y, n: 0}; regions.push(cur); }
      cur.n += rowInk[y];
    }
  }
  if (T) T.push(performance.now());
  const figs = [];
  regions.forEach(rg => {
    if (rg.y1 - rg.y0 + 1 < 36 || rg.n < 250) return;
    let x0 = W, x1 = -1;
    for (let y = rg.y0; y <= rg.y1; y++) {
      for (let x = 0; x < W; x++) {
        if (!skipCol(x) && ink((y * W + x) * 4)) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
        }
      }
    }
    if (x1 - x0 < 24) return;
    {
      const bw = x1 - x0 + 1, bh = rg.y1 - rg.y0 + 1;
      const rc = new Uint32Array(bh), cc = new Uint32Array(bw);
      for (let y = 0; y < bh; y++) {
        for (let x = 0; x < bw; x++) {
          if (ink(((rg.y0 + y) * W + x0 + x) * 4)) { rc[y]++; cc[x]++; }
        }
      }
      let rem = 0;
      for (let y = 0; y < bh; y++) {
        if (rc[y] > bw * 0.5) continue;
        for (let x = 0; x < bw; x++) {
          if (cc[x] <= bh * 0.6 && ink(((rg.y0 + y) * W + x0 + x) * 4)) rem++;
        }
      }
      if (rem < 500) return;
    }
    const pad = 6;
    const cx = Math.max(0, x0 - pad);
    const cy = Math.max(0, rg.y0 - pad);
    const cw = Math.min(W, x1 + pad + 1) - cx;
    const ch = Math.min(H, rg.y1 + pad + 1) - cy;
    const cv = document.createElement('canvas');
    cv.width = cw;
    cv.height = ch;
    cv.getContext('2d').drawImage(orig, cx, cy, cw, ch, 0, 0, cw, ch);
    figs.push({
      type: 'img',
      y0: rg.y0,
      y1: rg.y1,
      src: cv.toDataURL('image/webp', 0.9),
      w: Math.round(cw / scale),
      h: Math.round(ch / scale),
    });
  });
  return figs;
}

export function jsComputeStripChunks(px, W, H, k, THR = 200) {
  const rows = new Uint8Array(H);
  for (let y = 0; y < H; y++) {
    let n = 0;
    for (let xx = 0, o = y * W * 4; xx < W; xx += 2, o += 8) if (px[o] < THR) n++;
    rows[y] = n > 3 ? 1 : 0;
  }
  const GAP = 7;
  const bands = [];
  for (let y = 0, st = -1, last = -1; y <= H; y++) {
    if (y < H && rows[y]) {
      if (st < 0) st = y;
      last = y;
    } else if (st >= 0 && (y === H || y - last > GAP)) {
      bands.push({y0: st, y1: last});
      st = -1;
    }
  }
  const real = bands.filter(b => b.y1 - b.y0 >= 6);
  if (real.length < 2) return null;
  const total = real.reduce((a, b) => a + (b.y1 - b.y0 + 1), 0);
  const nChunks = Math.max(2, Math.min(real.length, k * 2));
  const target = total / nChunks;
  const chunks = [];
  let cur = null, acc = 0;
  real.forEach(b => {
    if (!cur) { cur = {y0: b.y0, y1: b.y1}; acc = 0; }
    else cur.y1 = b.y1;
    acc += b.y1 - b.y0 + 1;
    if (acc >= target && chunks.length < nChunks - 1) { chunks.push(cur); cur = null; }
  });
  if (cur) chunks.push(cur);
  return chunks.length < 2 ? null : chunks;
}
