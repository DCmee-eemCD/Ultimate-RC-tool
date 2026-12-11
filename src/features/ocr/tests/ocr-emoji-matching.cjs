const fs = require('node:fs');
const assert = require('node:assert/strict');
const {ROOT, launchExtension} = require('../../../../tests/lib/browser.cjs');
(async () => {
  const ctx = await launchExtension('emoji-matching');
  try {
    const page = await ctx.newPage(); await page.goto('about:blank');
    await page.addScriptTag({content: fs.readFileSync(require('node:path').join(ROOT, 'src/features/ocr/engine/ocr-fidelity.js'), 'utf8')});
    const result = await page.evaluate(async ({src, font}) => {
      const im = new Image(); im.src = src; await im.decode();
      const results = [];
      for (const scale of [1, 2]) for (const [emoji, x, y, w, h] of [['🌟',363,25,24,25], ['🚀',527,50,25,27]]) {
        const c=document.createElement('canvas'); c.width=w*scale;c.height=h*scale;
        c.getContext('2d').drawImage(im,x,y,w,h,0,0,c.width,c.height);
        results.push({emoji,scale,actual:recognizeEmoji(c)});
      }
      document.fonts.add(await new FontFace('EarthTest',`url(data:font/ttf;base64,${font})`).load());
      for (const emoji of ['🌍','🌎','🌏']) {
        const c=document.createElement('canvas');c.width=240;c.height=72;
        const x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,240,72);x.font='24px EarthTest';x.textBaseline='top';x.fillText(emoji,8,8);
        const actual=recognizeEmoji(c);
        x.font='24px Arial';x.fillStyle='black';x.fillText('Earth',64,8);
        const line={text:'@ Earth',bbox:{x0:8,y0:0,x1:150,y1:48},words:[{text:'@',bbox:{x0:8,y0:0,x1:40,y1:48}},{text:'Earth',bbox:{x0:64,y0:0,x1:150,y1:48}}]};
        protectGlyphs({blocks:[{paragraphs:[{lines:[line]}]}]},c,1);
        results.push({emoji,actual,copy:line.rcVisual?.copyText});
      }
      return results;
    }, {src:'data:image/png;base64,'+fs.readFileSync('tests/fixtures/matching-table.png').toString('base64'),font:fs.readFileSync('.transfer/NotoColorEmoji.ttf').toString('base64')});
    for(const r of result) assert.equal(r.actual,r.emoji,`recognize ${r.emoji} at scale ${r.scale||1}`);
    for(const r of result.filter(r=>!r.scale)) assert.equal(r.copy,r.emoji+' Earth');
    const sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker');
    await page.goto('chrome-extension://'+new URL(sw.url()).host+'/offscreen.html');
    const text=await page.evaluate(async src=>{
      const core=await RCOcrReady, worker=await Tesseract.createWorker('vie+eng',1,RC.workerOptions);
      try {
        const im=new Image();im.src=src;await im.decode();
        return (await core.ocrPipeline(im,async(c,options={})=>(await worker.recognize(c.toDataURL(),options,{blocks:true,text:true})).data,1)).text;
      }finally{await worker.terminate();}
    },'data:image/png;base64,'+fs.readFileSync('tests/fixtures/matching-table.png').toString('base64'));
    for(const emoji of ['🌟','🚀'])assert.ok(text.includes(emoji),`full screenshot OCR recovers ${emoji}: ${text}`);
    for (const threads of [2, 4]) {
      const text = await page.evaluate(async ({url, threads}) => {
        try { return (await run({url, langs:'vie+eng', threads})).text; }
        finally { await dispose(); }
      }, {url:'data:image/png;base64,'+fs.readFileSync('tests/fixtures/matching-table.png').toString('base64'),threads});
      for(const emoji of ['🌟','🚀'])assert.ok(text.includes(emoji),`${threads} workers recover ${emoji}: ${text}`);
    }
    console.log('PASS: screenshot star/rocket and all three Earth emoji recognized.');
  }finally{await ctx.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
