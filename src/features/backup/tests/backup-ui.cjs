const assert = require('node:assert/strict');
const fs = require('node:fs');
const {launchExtension} = require('../../../../tests/lib/browser.cjs');

(async () => {
  const ctx = await launchExtension('backup-ui', {viewport: {width: 1280, height: 900}});
  try {
    await ctx.route('https://fsc-edunext.fpt.edu.vn/**', r =>
      r.fulfill({contentType: 'text/html', body: '<html><body style="background:#e7ecf2"><div class="chat-messages"></div></body></html>'})
    );

    const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker');
    const extensionId = new URL(sw.url()).hostname;

    const seededChatKit = {
      primary: '#123456',
      fontSize: 18,
      consoleWidth: 440,
      consoleHeight: 680,
      ocrVie: false,
      ocrEng: true,
      ocrThreads: 4,
      hubIdle: 30,
      sourceFirst: true,
      wip: false,
      musicUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    };
    const seededLlm = {
      endpoint: 'https://api.example.test/v1',
      model: 'backup-test-model',
      key: 'sk-backup-browser-secret',
    };

    await sw.evaluate(async ({chatKit, llm}) => {
      await chrome.storage.local.set({chatKit, rcLlmConfig: llm});
    }, {chatKit: seededChatKit, llm: seededLlm});

    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    await page.goto('https://fsc-edunext.fpt.edu.vn/rc-backup-test');
    await page.locator('#rc-kit #gear').click();
    await page.locator('#rc-kit [data-tab="feat"]').click();

    // Ensure secret never enters MAIN world.
    assert.equal(await page.evaluate(() => GM_getValue('rcLlmConfig')), undefined);

    const frameEl = page.locator('#rc-kit #rc-backup-frame');
    await frameEl.waitFor({state: 'visible'});
    const frame = page.frameLocator('#rc-kit #rc-backup-frame');
    await frame.locator('#backup-export').waitFor({state: 'visible'});

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      frame.locator('#backup-export').click(),
    ]);
    assert.equal(download.suggestedFilename(), 'Ultimate-RC-settings.json');
    const downloadPath = await download.path();
    const raw = fs.readFileSync(downloadPath, 'utf8');
    const doc = JSON.parse(raw);

    assert.equal(doc.format, 'ultimate-rc-settings');
    assert.equal(doc.version, 1);
    assert.equal(doc.settings.primary, '#123456');
    assert.equal(doc.settings.fontSize, 18);
    assert.equal(doc.settings.consoleWidth, 440);
    assert.equal(doc.settings.ocrVie, false);
    assert.equal(doc.settings.ocrThreads, 4);
    assert.equal(doc.settings.musicUrl, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    assert.deepEqual(doc.llm, seededLlm);

    // Wipe storage and confirm backup import restores both chatKit and rcLlmConfig.
    await sw.evaluate(async () => {
      await chrome.storage.local.set({chatKit: {primary: '#ffffff', fontSize: 14, uiTab: 'feat'}});
      await chrome.storage.local.remove('rcLlmConfig');
    });

    await page.reload();
    await page.locator('#rc-kit #gear').click();
    await page.locator('#rc-kit [data-tab="feat"]').click();
    await frame.locator('#backup-import').waitFor({state: 'visible'});

    await Promise.all([
      page.waitForNavigation({waitUntil: 'load'}),
      frame.locator('#backup-file').setInputFiles(downloadPath),
    ]);

    const restored = await sw.evaluate(async () => {
      return await chrome.storage.local.get(['chatKit', 'rcLlmConfig']);
    });
    assert.equal(restored.chatKit.primary, '#123456');
    assert.equal(restored.chatKit.fontSize, 18);
    assert.equal(restored.chatKit.consoleWidth, 440);
    assert.equal(restored.chatKit.ocrVie, false);
    assert.equal(restored.chatKit.ocrThreads, 4);
    assert.equal(restored.chatKit.musicUrl, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    assert.deepEqual(restored.rcLlmConfig, seededLlm);

    // Standalone page rejects invalid JSON cleanly.
    const standalone = await ctx.newPage();
    standalone.on('pageerror', e => errors.push(e.message));
    await standalone.goto(`chrome-extension://${extensionId}/settings-backup.html`);
    await standalone.locator('#backup-file').setInputFiles({
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({format: 'wrong', version: 1})),
    });
    await standalone.locator('#backup-status[data-state="error"]').waitFor({state: 'visible'});
    const errText = await standalone.locator('#backup-status').textContent();
    assert.match(errText, /Không nhập được/);

    assert.deepEqual(errors, []);
    console.log('PASS: embedded & standalone backup export/import restore all settings + AI key with zero MAIN-world secret leak.');
  } finally {
    await ctx.close();
  }
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
