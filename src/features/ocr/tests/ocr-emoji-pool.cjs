const fs = require('node:fs');
const assert = require('node:assert/strict');
const {ROOT, launchExtension} = require('../../../../tests/lib/browser.cjs');

const source = fs.readFileSync(require('node:path').join(ROOT, 'src/features/ocr/engine/ocr-fidelity.js'), 'utf8');
const pool = JSON.parse(source.match(/const notoEmojiReferences = (\{.*\});/)[1]);
const font = fs.readFileSync('.transfer/NotoColorEmoji.ttf').toString('base64');

(async () => {
  const context = await launchExtension('ocr-emoji-pool');
  try {
    const page = await context.newPage();
    await page.goto('about:blank');
    await page.addScriptTag({content: source});
    const results = await page.evaluate(async ({emojiPool, fontData}) => {
      const face = new FontFace('RCNotoPoolTest', `url(data:font/ttf;base64,${fontData})`);
      document.fonts.add(await face.load());
      return emojiPool.map(emoji => {
      const canvas = document.createElement('canvas');
      canvas.width = 160; canvas.height = 80;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'white'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = '32px RCNotoPoolTest'; ctx.textBaseline = 'top'; ctx.fillStyle = '#d02020';
      ctx.fillText(emoji, 8, 8);
      ctx.font = '26px Arial'; ctx.fillStyle = '#222'; ctx.fillText('Heading', 55, 42);
      const line = {
        text: '@ Heading', bbox: {x0: 0, x1: 150, y0: 0, y1: 70},
        words: [
          {text: '@', bbox: {x0: 8, x1: 50, y0: 0, y1: 70}},
          {text: 'Heading', bbox: {x0: 55, x1: 150, y0: 0, y1: 70}},
        ],
      };
      protectGlyphs({blocks: [{paragraphs: [{lines: [line]}]}]}, canvas, 1);
      return {emoji, copyText: line.rcVisual?.copyText || null};
      });
    }, {emojiPool: Object.keys(pool), fontData: font});
    const failures = results.filter(({emoji, copyText}) => copyText !== `${emoji} Heading`);
    assert.deepEqual(failures, [], 'every Noto pool emoji should be recovered as selectable text');
    console.log(`PASS: ${results.length} pooled emoji recover as selectable Unicode.`);
  } finally {
    await context.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
