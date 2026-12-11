// Unit test for immediate OCR reset, duplicate reset, stale result rejection, and settings retention.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

const ROOT = path.resolve(__dirname, '../../../..');

(async () => {
  let exists = true, closes = 0, creates = 0, finishJob;
  const saved = {chatKit: {ocrEng: true}};
  globalThis.chrome = {
    tabs: {onRemoved: {addListener() {}}},
    runtime: {
      id: 'test',
      getURL: p => 'chrome-extension://test/' + p,
      getContexts: async () => (exists ? [{}] : []),
      sendMessage: () => new Promise(resolve => { finishJob = resolve; }),
      onMessage: {addListener() {}},
      onConnect: {addListener() {}},
    },
    offscreen: {
      closeDocument: async () => { exists = false; closes++; },
      createDocument: async () => { exists = true; creates++; },
    },
    storage: {local: {set: async values => Object.assign(saved, values)}},
  };

  const {offscreen, resetOcr} = await import(
    pathToFileURL(path.join(ROOT, 'src/features/ocr/background/ocr-background.js')).href
  );

  // A running scan must not prevent reset, nor return stale text afterwards.
  const oldJob = offscreen('run');
  while (!finishJob) await new Promise(resolve => setImmediate(resolve));
  await Promise.all([resetOcr(), resetOcr()]);
  assert.equal(closes, 1);
  assert.equal(saved.rc_ocr_status.pending, 0);
  assert.equal(saved.chatKit.ocrEng, true);
  finishJob({result: {text: 'stale'}});
  await assert.rejects(oldJob, /OCR/);
  await resetOcr(); // Reset with no document is also valid.
  assert.equal(closes, 1);
  finishJob = null;
  const freshJob = offscreen('run');
  while (!finishJob) await new Promise(resolve => setImmediate(resolve));
  finishJob({result: {text: 'fresh'}});
  assert.equal((await freshJob).text, 'fresh');
  assert.equal(creates, 1);
  console.log('PASS: immediate reset, duplicate reset, stale result rejection, settings retained, fresh OCR session.');
})().catch(error => { console.error(error); process.exitCode = 1; });
