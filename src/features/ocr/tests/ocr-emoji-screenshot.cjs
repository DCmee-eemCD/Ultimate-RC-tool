const fs = require('node:fs');
const assert = require('node:assert/strict');
const {ROOT, launchExtension} = require('../../../../tests/lib/browser.cjs');

(async () => {
  const context = await launchExtension('ocr-emoji-screenshot');
  try {
    const page = await context.newPage();
    await page.goto('about:blank');
    await page.addScriptTag({content: fs.readFileSync(require('node:path').join(ROOT, 'src/features/ocr/engine/ocr-fidelity.js'), 'utf8')});
    const results = await page.evaluate(async src => {
      const image = new Image(); image.src = src; await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width; canvas.height = image.height;
      canvas.getContext('2d').drawImage(image, 0, 0);
      return [
        ['🎉', 27, 51, 26, 49, '@'],
        ['🔥', 38, 59, 236, 259, '@'],
        ['💪', 27, 51, 263, 286, '@'],
        ['📝', 27, 51, 394, 417, 'E#'],
        ['💌', 27, 51, 448, 471, '@'],
      ].map(([emoji, x0, x1, y0, y1, token]) => {
        const line = {text: token + ' Heading', bbox: {x0, x1: 600, y0, y1}, words: [
          {text: token, bbox: {x0, x1, y0, y1}},
          {text: 'Heading', bbox: {x0: 62, x1: 600, y0, y1}},
        ]};
        protectGlyphs({blocks:[{paragraphs:[{lines:[line]}]}]}, canvas, 1);
        return {emoji, copy: line.rcVisual?.copyText};
      });
    }, 'data:image/png;base64,' + fs.readFileSync('tests/fixtures/emoji-lesson.png').toString('base64'));
    for (const result of results) assert.equal(result.copy, result.emoji + ' Heading');
    const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
    await page.goto('chrome-extension://' + new URL(worker.url()).host + '/offscreen.html');
    const text = await page.evaluate(async src => {
      const core = await RCOcrReady;
      const worker = await Tesseract.createWorker('vie+eng', 1, RC.workerOptions);
      try {
        const image = new Image(); image.src = src; await image.decode();
        const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
        canvas.getContext('2d').drawImage(image, 0, 0);
        const result = await core.ocrPipeline(canvas, async c => (await worker.recognize(c.toDataURL(), {}, {blocks:true,text:true})).data, 1);
        return result.text;
      } finally { await worker.terminate(); }
    }, 'data:image/png;base64,' + fs.readFileSync('tests/fixtures/emoji-lesson.png').toString('base64'));
    for (const emoji of ['🎉', '🔥', '💪', '📝', '💌']) assert.ok(text.includes(emoji), `full OCR must recover ${emoji}: ${text}`);
    console.log('PASS: screenshot emoji recovered as selectable Unicode.');
  } finally { await context.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
