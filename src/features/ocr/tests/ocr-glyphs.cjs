const fs = require('node:fs');
const assert = require('node:assert/strict');
const {ROOT, launchExtension} = require('../../../../tests/lib/browser.cjs');

(async () => {
  const context = await launchExtension('ocr-glyphs');
  try {
    const page = await context.newPage();
    await page.goto('about:blank');
    await page.addScriptTag({content: fs.readFileSync(require('node:path').join(ROOT, 'src/features/ocr/engine/ocr-fidelity.js'), 'utf8')});
    const results = await page.evaluate(() => {
      function fixture(label, scale, token) {
        const canvas = document.createElement('canvas');
        canvas.width = 420 * scale; canvas.height = 70 * scale;
        const ctx = canvas.getContext('2d');
        ctx.scale(scale, scale);
        ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 420, 70);
        ctx.font = '26px Arial'; ctx.fillStyle = '#d02020';
        ctx.fillText(label, 20, 42);
        const end = 20 + ctx.measureText(label).width;
        const emojiX = end + 35;
        ctx.fillText('🔥', emojiX, 42);
        const bb = (x0, x1) => ({x0:x0*scale, x1:x1*scale, y0:16*scale, y1:46*scale});
        const line = {text:label + ' ' + token, bbox:bb(20, emojiX+30), words:[
          {text:label, bbox:bb(20, end)}, {text:token, bbox:bb(emojiX, emojiX+29)},
        ]};
        protectGlyphs({blocks:[{paragraphs:[{lines:[line]}]}]}, canvas, scale);
        return {label, visual:line.rcVisual};
      }
      return [1, 2].flatMap(scale => ['Red', 'Congratulations', 'Go', 'a', '2'].flatMap(label =>
        ['@', 'A', '🔥'].map(token => ({scale, token, ...fixture(label, scale, token)}))));
    });
    for (const result of results) {
      assert.ok(result.visual, 'colored heading must not disable emoji repair');
      assert.equal(result.visual.copyText, result.label + ' 🔥', 'preserve colored words exactly once and recover flame');
      assert.equal(result.visual.parts.some(p => p.type === 'icon'), false, 'ordinary colored text must not become an image');
    }

    const clusterResults = await page.evaluate(async () => {
      const bb = (x0, x1, scale) => ({x0: x0 * scale, x1: x1 * scale, y0: 16 * scale, y1: 46 * scale});
      const out = [];
      for (const scale of [1, 2]) {
        // 1. Adjacent pair 🔥🚀 with noise token on 🔥 and stray "of" on 🚀.
        {
          const canvas = document.createElement('canvas');
          canvas.width = 360 * scale; canvas.height = 70 * scale;
          const ctx = canvas.getContext('2d');
          ctx.scale(scale, scale);
          ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 360, 70);
          ctx.font = '26px Arial'; ctx.fillStyle = '#000';
          ctx.fillText('Nice!', 20, 42);
          ctx.fillText('🔥', 100, 42);
          ctx.fillText('🚀', 128, 42);
          const line = {text: 'Nice! @ of', bbox: bb(20, 165, scale), words: [
            {text: 'Nice!', bbox: bb(20, 84, scale)},
            {text: '@', bbox: bb(100, 130, scale)},
            {text: 'of', bbox: bb(126, 162, scale)},
          ]};
          protectGlyphs({blocks: [{paragraphs: [{lines: [line]}]}]}, canvas, scale);
          out.push({kind: 'pair', scale, visual: line.rcVisual});
        }
        // 2. Triple adjacent emojis 🔥🚀💪 (wider than 48px at native scale).
        {
          const canvas = document.createElement('canvas');
          canvas.width = 360 * scale; canvas.height = 70 * scale;
          const ctx = canvas.getContext('2d');
          ctx.scale(scale, scale);
          ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 360, 70);
          ctx.font = '26px Arial'; ctx.fillStyle = '#000';
          ctx.fillText('Go!', 20, 42);
          ctx.fillText('🔥', 90, 42);
          ctx.fillText('🚀', 118, 42);
          ctx.fillText('💪', 146, 42);
          const line = {text: 'Go! @ * #', bbox: bb(20, 185, scale), words: [
            {text: 'Go!', bbox: bb(20, 68, scale)},
            {text: '@', bbox: bb(90, 120, scale)},
            {text: '*', bbox: bb(118, 148, scale)},
            {text: '#', bbox: bb(146, 180, scale)},
          ]};
          protectGlyphs({blocks: [{paragraphs: [{lines: [line]}]}]}, canvas, scale);
          out.push({kind: 'triple', scale, visual: line.rcVisual});
        }
        // 3. Unrecognized colored icon fallback with noise token + stray "of".
        {
          const canvas = document.createElement('canvas');
          canvas.width = 360 * scale; canvas.height = 70 * scale;
          const ctx = canvas.getContext('2d');
          ctx.scale(scale, scale);
          ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 360, 70);
          ctx.font = '24px Arial'; ctx.fillStyle = '#000';
          ctx.fillText('Icon', 20, 42);
          // Draw a custom purple/teal striped diamond not matching any emoji.
          ctx.fillStyle = '#7c3aed';
          ctx.beginPath();
          ctx.moveTo(112, 18); ctx.lineTo(126, 32); ctx.lineTo(112, 46); ctx.lineTo(98, 32);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#06b6d4';
          ctx.fillRect(106, 26, 12, 12);
          const line = {text: 'Icon @ of', bbox: bb(20, 140, scale), words: [
            {text: 'Icon', bbox: bb(20, 74, scale)},
            {text: '@', bbox: bb(96, 128, scale)},
            {text: 'of', bbox: bb(100, 126, scale)},
          ]};
          protectGlyphs({blocks: [{paragraphs: [{lines: [line]}]}]}, canvas, scale);
          const iconPart = line.rcVisual?.parts.find(p => p.type === 'icon');
          let cornerAlphas = null;
          if (iconPart) {
            const img = new Image();
            img.src = iconPart.src;
            await img.decode();
            const ic = document.createElement('canvas');
            ic.width = img.width; ic.height = img.height;
            const ictx = ic.getContext('2d');
            ictx.drawImage(img, 0, 0);
            const id = ictx.getImageData(0, 0, ic.width, ic.height).data;
            const w = ic.width, h = ic.height;
            cornerAlphas = [
              id[3],
              id[(w - 1) * 4 + 3],
              id[((h - 1) * w) * 4 + 3],
              id[((h - 1) * w + (w - 1)) * 4 + 3],
            ];
          }
          out.push({kind: 'fallback', scale, visual: line.rcVisual, cornerAlphas});
        }
      }
      return out;
    });
    for (const r of clusterResults) {
      assert.ok(r.visual, `${r.kind} at scale ${r.scale} must produce rcVisual`);
      if (r.kind === 'pair') {
        assert.ok(r.visual.copyText.includes('🔥') && r.visual.copyText.includes('🚀'), `pair scale ${r.scale} recovers both emojis: ${r.visual.copyText}`);
        assert.equal(/\bof\b/.test(r.visual.copyText), false, `pair scale ${r.scale} suppresses stray "of": ${r.visual.copyText}`);
        assert.equal(r.visual.parts.some(p => p.type === 'icon'), false, `pair scale ${r.scale} emits no icon fallback`);
      } else if (r.kind === 'triple') {
        assert.ok(r.visual.copyText.includes('🔥') && r.visual.copyText.includes('🚀') && r.visual.copyText.includes('💪'), `triple scale ${r.scale} recovers all 3 emojis: ${r.visual.copyText}`);
        assert.equal(r.visual.parts.some(p => p.type === 'icon'), false, `triple scale ${r.scale} emits no icon fallback`);
      } else if (r.kind === 'fallback') {
        assert.equal(r.visual.parts.some(p => p.type === 'icon'), true, `fallback scale ${r.scale} emits an icon crop`);
        assert.deepEqual(r.cornerAlphas, [0, 0, 0, 0], `fallback scale ${r.scale} icon corners must be transparent`);
        assert.equal(/\bof\b/.test(r.visual.copyText), false, `fallback scale ${r.scale} suppresses stray "of": ${r.visual.copyText}`);
      }
    }
    console.log('PASS: 30 colored-word cases + 6 adjacent/triple/fallback emoji cases at both scales');
  } finally { await context.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
