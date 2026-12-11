// Shared OCR pipeline used by both the active offscreen runtime (ocr-core.js)
// and the legacy image-tab runner (ocr-engine.js).
import {jsPreprocessPixels, jsExtractFigures, jsComputeStripChunks} from './ocr-kernels-js.js';

export function createOcrPipeline({
  getKernels,
  extractOcrTables,
  protectGlyphs,
  coreFidelity = true,
}) {
  function buildResult(data, orig, scale) {
    const kernels = getKernels();
    const W = orig.width, H = orig.height, T = [performance.now()];
    const lines = [];
    (data.blocks || []).forEach(b => (b.paragraphs || []).forEach((p, pi) => (p.lines || []).forEach(l => {
      let t = (l.text || '').replace(/\s+$/g, '');
      if (!coreFidelity) {
        t = t.replace(/\s+(\S{1,4})$/u, (m, k) => ((k.match(/[\p{L}\p{N}]/gu) || []).length / k.length < 0.5 && !/^[.,;:!?)\]"']+$/.test(k) ? '' : m));
      }
      const n = t.replace(/\s/g, '').length;
      const al = (t.match(/[\p{L}\p{N}]/gu) || []).length;
      const clean = n > 0 && al / n >= 0.6 && al >= 3;
      const hh = l.bbox.y1 - l.bbox.y0;
      const mathy = n >= 4 && al >= 3 && l.confidence >= 40 && hh <= 100 && /[=+·×÷\/^²³√π∑∫]/.test(t);
      const ok = coreFidelity
        ? (al >= 3 && hh <= 100 && l.confidence >= 35 && /^\s*[a-zA-Z0-9][).]/.test(t)) ||
          (clean && n >= 8 && l.confidence >= 45 && hh <= 100) ||
          (clean && ((n >= 3 && l.confidence >= 75) || (n >= 6 && l.confidence >= 60))) ||
          mathy
        : (clean && ((n >= 3 && l.confidence >= 75) || (n >= 6 && l.confidence >= 60))) || mathy;
      lines.push({
        ...(coreFidelity ? {visual: l.rcVisual} : {}),
        t,
        ok: coreFidelity ? (ok || !!l.rcVisual) : ok,
        weak: n < 5,
        ck: l.ck,
        pid: (b.bbox ? b.bbox.y0 : 0) + ':' + (p.bbox ? p.bbox.y0 : pi),
        y0: l.bbox.y0,
        y1: l.bbox.y1,
      });
    })));

    let good = lines.filter(l => l.ok);
    const covered = new Uint8Array(H);
    good.filter(l => !l.weak || (coreFidelity && l.visual)).forEach(l => {
      for (let y = Math.max(0, l.y0 - 3); y < Math.min(H, l.y1 + 3); y++) covered[y] = 1;
    });
    const px = orig.getContext('2d', {willReadFrequently: true}).getImageData(0, 0, W, H).data;
    T.push(performance.now());

    let figs;
    if (kernels && px.byteLength <= 64 * 1024 * 1024) {
      const rects = kernels.figures(px, W, H, covered);
      T.push(performance.now());
      T.push(performance.now());
      figs = [];
      for (let i = 0; i < rects.length; i += 6) {
        const [cx, cy, cw, ch, y0, y1] = rects.slice(i, i + 6);
        const cv = document.createElement('canvas');
        cv.width = cw;
        cv.height = ch;
        cv.getContext('2d').drawImage(orig, cx, cy, cw, ch, 0, 0, cw, ch);
        figs.push({
          type: 'img',
          y0,
          y1,
          src: cv.toDataURL('image/webp', 0.9),
          w: Math.round(cw / scale),
          h: Math.round(ch / scale),
        });
      }
    } else {
      figs = jsExtractFigures(px, W, H, covered, orig, scale, T);
    }

    good = good.filter(l => (coreFidelity && l.visual) || !l.weak || !figs.some(f => l.y1 >= f.y0 - 10 && l.y0 <= f.y1 + 10));
    const items = good
      .map(l => ({...(coreFidelity ? {visual: l.visual} : {}), type: 'line', y0: l.y0, y1: l.y1, t: l.t, pid: l.pid, ck: l.ck}))
      .concat(figs, data.rcTables || [])
      .sort((a, b) => a.y0 - b.y0);

    const segs = [];
    let buf = '', lastPid = null, prev = null;
    const flush = () => {
      if (buf.trim()) segs.push({type: 'text', text: buf.trim()});
      buf = '';
      lastPid = null;
      prev = null;
    };

    items.forEach(it => {
      if (coreFidelity && it.visual) { flush(); segs.push(it.visual); return; }
      if (it.rows) {
        flush();
        segs.push({
          type: 'table',
          rows: it.rows,
          header: it.header,
          text: it.rows.map(row => row.map(cell => cell.replace(/\s+/g, ' ').trim()).join('\t')).join('\n'),
        });
        return;
      }
      if (it.type === 'img') { flush(); segs.push({type: 'img', src: it.src, w: it.w, h: it.h}); return; }
      let newPara = it.pid !== lastPid;
      if (prev && it.ck !== undefined && prev.ck !== undefined && it.ck !== prev.ck) {
        newPara = (it.y0 - prev.y1) > 0.8 * Math.max(8, prev.y1 - prev.y0);
      }
      buf += (buf ? (newPara ? '\n\n' : '\n') : '') + it.t;
      lastPid = it.pid;
      prev = it;
    });
    flush();

    const text = coreFidelity
      ? segs.filter(g => g.type === 'text' || g.preserved).map(g => (g.preserved ? g.copyText : g.text)).join('\n\n')
      : segs.filter(g => g.type === 'text').map(g => g.text).join('\n\n');
    const tableText = segs
      .filter(g => g.type === 'text' || g.type === 'table' || g.preserved)
      .map(g => (g.preserved ? g.copyText : g.text))
      .join('\n\n');
    T.push(performance.now());

    return {
      text: segs.some(g => g.type === 'table') ? tableText : text,
      segments: segs,
      t: {
        lay: Math.round(T[1] - T[0]),
        bang: Math.round(T[2] - T[1]),
        vung: Math.round(T[3] - T[2]),
        hinh: Math.round(T[4] - T[3]),
        hinhs: figs.length,
      },
    };
  }

  async function recognizeStrips(c, x, recognize, k) {
    const kernels = getKernels();
    const W = c.width, H = c.height;
    if (k < 2 || H < 200) return recognize(c);
    const px = x.getImageData(0, 0, W, H).data;
    const THR = 200;
    let chunks;
    if (kernels && px.byteLength <= 64 * 1024 * 1024) {
      const boxes = kernels.strips(px, W, H, k);
      chunks = [];
      for (let i = 0; i < boxes.length; i += 4) {
        chunks.push({x0: boxes[i], y0: boxes[i + 1], x1: boxes[i + 2], y1: boxes[i + 3]});
      }
      if (chunks.length < 2) return recognize(c);
    } else {
      chunks = jsComputeStripChunks(px, W, H, k, THR);
      if (!chunks) return recognize(c);
    }

    const M = 14;
    const parts = await Promise.all(chunks.map((ch, ci) => {
      let x0 = ch.x0 ?? W, x1 = ch.x1 ?? -1;
      if (ch.x0 === undefined) {
        for (let y = ch.y0; y <= ch.y1; y++) {
          for (let xx = 0, o = y * W * 4; xx < W; xx++, o += 4) {
            if (px[o] < THR) {
              if (xx < x0) x0 = xx;
              if (xx > x1) x1 = xx;
            }
          }
        }
        if (x1 < 0) { x0 = 0; x1 = W - 1; }
        x0 = Math.max(0, x0 - 4);
        x1 = Math.min(W - 1, x1 + 4);
      }
      const cw = x1 - x0 + 1, chh = ch.y1 - ch.y0 + 1;
      const sc = document.createElement('canvas');
      sc.width = cw + 2 * M;
      sc.height = chh + 2 * M;
      const sx = sc.getContext('2d');
      sx.fillStyle = '#fff';
      sx.fillRect(0, 0, sc.width, sc.height);
      sx.drawImage(c, x0, ch.y0, cw, chh, M, M, cw, chh);
      const ts = performance.now();
      return recognize(sc).then(d => ({d, off: ch.y0 - M, offX: x0 - M, ci, ms: Math.round(performance.now() - ts)}));
    }));

    const blocks = [];
    parts.forEach(({d, off, offX, ci}) => (d.blocks || []).forEach(b => {
      const sh = bb => (bb
        ? (coreFidelity
          ? Object.assign({}, bb, {x0: bb.x0 + offX, x1: bb.x1 + offX, y0: bb.y0 + off, y1: bb.y1 + off})
          : Object.assign({}, bb, {y0: bb.y0 + off, y1: bb.y1 + off}))
        : bb);
      blocks.push(Object.assign({}, b, {
        bbox: sh(b.bbox),
        paragraphs: (b.paragraphs || []).map(p => Object.assign({}, p, {
          bbox: sh(p.bbox),
          lines: (p.lines || []).map(l => Object.assign({}, l, {
            bbox: sh(l.bbox),
            ...(coreFidelity
              ? {words: (l.words || []).map(w => ({...w, bbox: sh(w.bbox), symbols: (w.symbols || []).map(s => ({...s, bbox: sh(s.bbox)}))}))}
              : {}),
            ck: ci,
          })),
        })),
      }));
    }));
    return {blocks, text: parts.map(p => p.d.text || '').join('\n'), strips: parts.length, stripMs: parts.map(p => p.ms)};
  }

  async function ocrPipeline(im, recognize, par) {
    const kernels = getKernels();
    const nw = im.naturalWidth || im.width;
    const nh = im.naturalHeight || im.height;
    const scale = nw < 1400 ? 2 : 1;
    const orig = document.createElement('canvas');
    orig.width = nw * scale;
    orig.height = nh * scale;
    const ox = orig.getContext('2d', {willReadFrequently: true});
    ox.fillStyle = '#fff';
    ox.fillRect(0, 0, orig.width, orig.height);
    ox.imageSmoothingQuality = 'high';
    ox.drawImage(im, 0, 0, orig.width, orig.height);

    const c = document.createElement('canvas');
    c.width = orig.width;
    c.height = orig.height;
    const x = c.getContext('2d', {willReadFrequently: true});
    x.drawImage(orig, 0, 0);

    const id = x.getImageData(0, 0, c.width, c.height);
    const px = id.data;
    if (kernels && px.byteLength <= 64 * 1024 * 1024) kernels.preprocess(px);
    else jsPreprocessPixels(px);
    x.putImageData(id, 0, 0);

    const t1 = performance.now();
    const tables = extractOcrTables ? await extractOcrTables(orig, c, recognize, scale, par || 1) : [];
    for (const table of tables) {
      for (const context of [x, ox]) {
        context.fillStyle = '#fff';
        context.fillRect(
          table.x0 - 2 * scale,
          table.y0 - 2 * scale,
          table.x1 - table.x0 + 4 * scale,
          table.y1 - table.y0 + 4 * scale
        );
      }
    }

    const data = await recognizeStrips(c, x, recognize, par || 1);
    data.rcTables = tables;
    const t2 = performance.now();
    if (protectGlyphs) protectGlyphs(data, orig, scale);
    const res = buildResult(data, orig, scale);
    res.ms = {
      ocr: Math.round(t2 - t1),
      post: Math.round(performance.now() - t2),
      strips: data.strips || 1,
      stripMs: data.stripMs || [],
      t: res.t,
    };
    return res;
  }

  return {buildResult, recognizeStrips, ocrPipeline};
}
