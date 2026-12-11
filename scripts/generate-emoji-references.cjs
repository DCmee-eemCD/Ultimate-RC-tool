// Rebuild offline references from the official Noto Color Emoji font.
// Usage: node scripts/generate-emoji-references.cjs path/to/NotoColorEmoji.ttf
// Font source: https://github.com/googlefonts/noto-emoji/tree/main/2D/fonts
const fs = require('node:fs');
const {launchExtension} = require('../tests/lib/browser.cjs');
(async () => {
  const context = await launchExtension('emoji-references');
  try {
    const page = await context.newPage(); await page.goto('about:blank');
    const source = fs.readFileSync('src/features/ocr/engine/ocr-fidelity.js', 'utf8');
    await page.addScriptTag({content: source});
    const references = await page.evaluate(async base64 => {
      const font = new FontFace('RCNotoReference', `url(data:font/ttf;base64,${base64})`);
      document.fonts.add(await font.load());
      const seed = document.createElement('canvas'); seed.width = seed.height = 64;
      seed.getContext('2d').fillStyle = 'red'; seed.getContext('2d').fillRect(0, 0, 10, 10);
      recognizeEmoji(seed);
      const result = {};
      for (const text of new Set(emojiSamples.map(s => s.text))) {
        result[text] = [];
        for (const size of [14, 15, 16, 17, 18, 19, 20, 21, 22, 24, 28, 32, 40]) {
          const canvas = document.createElement('canvas'); canvas.width = canvas.height = 72;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 72, 72);
          ctx.font = `${size}px RCNotoReference`; ctx.textBaseline = 'top';
          ctx.fillText(text, 8, 8);
          // OCR upscales small input images before glyph repair. Preserve the
          // interpolation of small raster glyphs, not just larger font renders.
          for (const [scale, quality] of [[1, 'low'], [2, 'low'], [2, 'high']]) {
            const raster = document.createElement('canvas'); raster.width = raster.height = 72 * scale;
            const rx = raster.getContext('2d'); rx.imageSmoothingQuality = quality;
            rx.drawImage(canvas, 0, 0, raster.width, raster.height);
            const signature = emojiSignature(raster);
            if (signature) result[text].push(btoa(String.fromCharCode(...signature.map(v => Math.round(v * 255)))));
          }
        }
      }
      return result;
    }, fs.readFileSync(process.argv[2]).toString('base64'));
    const block = '// BEGIN NOTO REFERENCES\n    const notoEmojiReferences = ' + JSON.stringify(references) + ';\n    // END NOTO REFERENCES';
    fs.writeFileSync('src/features/ocr/engine/ocr-fidelity.js', source.replace(/\/\/ BEGIN NOTO REFERENCES[\s\S]*?\/\/ END NOTO REFERENCES/, block));
    console.log(`Generated ${Object.keys(references).length} offline emoji references.`);
  } finally { await context.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
