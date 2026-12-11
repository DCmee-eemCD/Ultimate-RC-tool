// Entrypoint for extension/ocr-engine.js (legacy image-tab OCR engine).
import {createOcrPipeline} from './ocr-pipeline.js';

(async function () {
  await RC.ready;
  const kernels = await RCWasm.ready;
  RC.pixelBackend = kernels ? 'rust' : 'javascript';
  const HUB_VER = __HUB_VER__;
  const log = (...a) => console.log('%c[RC]', 'color:#f59e0b', ...a);

  const {ocrPipeline} = createOcrPipeline({
    getKernels: () => kernels,
    extractOcrTables: typeof extractOcrTables === 'function' ? extractOcrTables : null,
    protectGlyphs: typeof protectGlyphs === 'function' ? protectGlyphs : null,
    coreFidelity: false,
  });

  function runImageTab() {
    const m = /[#&]rc-ocr=([\w-]+)/.exec(location.hash);
    if (!m) return;
    const lm = /[#&]l=([a-z+]+)/.exec(location.hash);
    const langs = lm ? lm[1] : 'vie+eng';
    const key = 'rc_ocr_' + m[1];
    let reported = false;
    const report = o => {
      if (reported) return;
      reported = true;
      GM_setValue(key, JSON.stringify(o));
      setTimeout(() => { try { RC.closeSelf(); } catch (e) {} }, 400);
    };
    (async () => {
      try {
        const im = new Image();
        im.src = new URLSearchParams(location.hash.slice(1)).get('src');
        await im.decode();
        const w = await Tesseract.createWorker(langs, 1, RC.workerOptions);
        const res = await ocrPipeline(im, async (c, options = {}) => (await w.recognize(c, options, {blocks: true, text: true})).data);
        try { await w.terminate(); } catch (e) {}
        report(res);
      } catch (e) {
        report({error: String((e && e.message) || e)});
      }
    })();
  }

  function runHubTab() {
    const myId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    GM_setValue('rc_ocr_hub_ver', HUB_VER);
    GM_setValue('rc_ocr_hub_owner', myId);
    const setTitle = () => { try { document.title = '🔎 RC OCR — tab nền, cứ để yên'; } catch (e) {} };
    setTitle();
    document.addEventListener('DOMContentLoaded', setTitle, {once: true});
    const processed = new Set();
    const startTs = Date.now() - 500;
    let sched = null, curLangs = '', workers = 0, recogActive = 0, lastJob = Date.now(), idleMs = 10 * 60000, maxW = 0;
    const hc = Math.max(1, (navigator.hardwareConcurrency || 4));
    const autoW = Math.max(1, Math.min(8, hc - 1));
    const closeSelf = () => { try { RC.closeSelf(); } catch (e) {} };
    const info = () => GM_setValue('rc_ocr_hub_info', workers + ' luồng · ' + (curLangs || '—'));
    const beat = () => {
      if (GM_getValue('rc_ocr_hub_owner') !== myId) { closeSelf(); return; }
      GM_setValue('rc_ocr_hub', Date.now());
      info();
      if (recogActive === 0 && idleMs > 0 && Date.now() - lastJob > idleMs) closeSelf();
    };
    beat();
    setInterval(beat, 5000);

    let poolLock = Promise.resolve();
    const ensurePool = langs => {
      const run = async () => {
        if (sched && curLangs !== langs) {
          while (recogActive > 0) await new Promise(r => setTimeout(r, 100));
          const old = sched;
          sched = null;
          workers = 0;
          try { await old.terminate(); } catch (e) {}
        }
        if (!sched) { sched = Tesseract.createScheduler(); curLangs = langs; workers = 0; }
        const need = Math.max(1, maxW || autoW);
        const adds = [];
        while (workers < need) {
          workers++;
          const sc = sched;
          adds.push(Tesseract.createWorker(langs, 1, RC.workerOptions).then(w => sc.addWorker(w)).catch(e => {
            workers = Math.max(0, workers - 1);
            log('⚠ tạo worker lỗi:', e);
          }));
        }
        info();
        if (adds.length) await Promise.all(adds);
        if (!workers) throw new Error('Không khởi tạo được OCR worker');
      };
      poolLock = poolLock.then(run, run);
      return poolLock;
    };

    const loadBitmap = async url => {
      try {
        const r = await fetch(url, {credentials: 'omit'});
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return await createImageBitmap(await r.blob());
      } catch (e1) {
        const blob = await new Promise((res, rej) => GM_xmlhttpRequest({
          method: 'GET',
          url,
          responseType: 'blob',
          onload: r => (r.status >= 200 && r.status < 300 ? res(r.response) : rej(new Error('HTTP ' + r.status))),
          onerror: () => rej(new Error('Không tải được ảnh trong tab OCR')),
        }));
        return await createImageBitmap(blob);
      }
    };

    const handle = async job => {
      const key = 'rc_ocr_' + job.id;
      const t0 = performance.now();
      GM_setValue(key, JSON.stringify({ack: true}));
      lastJob = Date.now();
      GM_setValue('rc_ocr_hub', lastJob);
      if (job.idle !== undefined) idleMs = job.idle * 60000;
      if (job.threads) maxW = job.threads;
      try {
        const bmp = await loadBitmap(job.url);
        const tLoad = performance.now() - t0;
        const langs = job.langs || 'vie+eng';
        await ensurePool(langs);
        const tPool = performance.now() - t0 - tLoad;
        recogActive++;
        let res;
        try {
          res = await Promise.race([
            ocrPipeline(bmp, async (c, options = {}) => (await sched.addJob('recognize', c, options, {blocks: true, text: true})).data, workers),
            new Promise((_, rej) => setTimeout(() => rej(new Error('OCR quá lâu (>120s)')), 120000)),
          ]);
        } finally {
          recogActive--;
          lastJob = Date.now();
          try { bmp.close(); } catch (e) {}
        }
        res.ms = Object.assign({load: Math.round(tLoad), pool: Math.round(tPool), total: Math.round(performance.now() - t0), workers}, res.ms);
        GM_setValue(key, JSON.stringify(res));
      } catch (e) {
        GM_setValue(key, JSON.stringify({error: String((e && e.message) || e)}));
      }
    };

    const consume = raw => {
      let list = [];
      try { list = typeof raw === 'string' ? JSON.parse(raw) : (raw || []); } catch (e) {}
      (Array.isArray(list) ? list : []).forEach(j => {
        if (!j || !j.id || processed.has(j.id) || Date.now() - j.ts > 5 * 60000) return;
        processed.add(j.id);
        if (j.cmd === 'quit') { if (j.ts >= startTs) closeSelf(); return; }
        handle(j);
      });
    };

    GM_addValueChangeListener('rc_ocr_inbox', (n, o, v) => consume(v));
    consume(GM_getValue('rc_ocr_inbox', '[]'));
  }

  if (location.protocol === 'chrome-extension:') {
    if (/[#&]rc-hub\b/.test(location.hash)) runHubTab();
    else runImageTab();
  }
})();
