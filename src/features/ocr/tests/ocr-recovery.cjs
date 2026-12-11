// Unit tests for OCR scan recovery, retry semantics, and offscreen blank-cache guard.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {pathToFileURL} = require('node:url');

const ROOT = path.resolve(__dirname, '../../../..');
const url = (id, signature = 'fresh') => `https://cdn-lab.fpt.edu.vn/chats-artifacts/chat-assistant:${id}:part-1.webp?sig=${signature}`;

let queueMod;
let fiberMod;

async function ensureLoaded() {
  if (!queueMod) {
    queueMod = await import(pathToFileURL(path.join(ROOT, 'src/features/ocr/page/ocr-queue.js')).href);
    fiberMod = await import(pathToFileURL(path.join(ROOT, 'src/features/source-first/fiber-reader.js')).href);
  }
}

async function setup({visible = [], history = [], recognize = async () => ({text: 'Recovered'})} = {}) {
  await ensureLoaded();
  const calls = [], messages = [];
  const localCfg = {sourceFirst: false, autoCopy: false, replaceBubble: false};
  const q = queueMod.createOcrQueue({
    getCfg: () => localCfg,
    containers: () => visible,
    urlOfContainer: c => c.url,
    getPerfEntries: () => history,
    resolveOriginal: u => fiberMod.originalResult(u, {
      sourceFirst: localCfg.sourceFirst,
      getContainers: () => visible,
      getUrlOf: c => c.url,
    }),
    recoverOriginals: () => {},
    toast: text => messages.push(text),
    log: () => {},
    setClipboard: () => {},
    ocrUrl: async u => { calls.push(u); return recognize(u); },
  });
  return {q, cfg: localCfg, calls, messages, groupId: queueMod.groupId};
}

const settle = () => new Promise(resolve => setImmediate(resolve));

test('manual scan uses the currently mounted conversation, not old resource history', async () => {
  const current = url('current'), old = url('old');
  const {q, calls} = await setup({visible: [{url: current}], history: [current, old]});
  q.forceScan(); await settle();
  assert.deepEqual(calls, [current]);
});

test('manual source recovery works even without a resource timing entry', async () => {
  const canvas = {object_key: 'current', url: url('current')};
  const cont = {url: canvas.url, __reactFiber$test: {memoizedProps: {canvas}, return: {
    memoizedProps: {messages: [{role: 'assistant', content: 'Exact original', metadata: {canvas}}]},
  }}};
  const {q, cfg, calls} = await setup({visible: [cont]});
  cfg.sourceFirst = true;
  q.forceScan();
  assert.equal(q.textByUrl.get(cont.url), 'Exact original');
  assert.equal(calls.length, 0);
});

test('manual retry uses the renewed image URL instead of an expired same-part URL', async () => {
  const expired = url('same', 'expired'), fresh = url('same');
  const {q, calls} = await setup({visible: [{url: fresh}], history: [expired, fresh]});
  q.forceScan(); await settle();
  assert.deepEqual(calls, [fresh]);
});

test('manual scan retains other parts of the current message', async () => {
  const first = url('multi'), second = first.replace('part-1', 'part-2');
  const {q, calls} = await setup({visible: [{url: first}], history: [first, second, url('old')]});
  q.forceScan(); await settle();
  assert.deepEqual(calls, [first, second]);
});

test('resource history remains a fallback when React URLs are unavailable', async () => {
  const expired = url('fallback', 'expired'), fresh = url('fallback');
  const {q, calls} = await setup({history: [expired, fresh]});
  q.forceScan(); await settle();
  assert.deepEqual(calls, [fresh]);
});

test('empty OCR results remain retryable and do not enter the successful text cache', async () => {
  const image = url('empty'); let attempts = 0;
  const {q, calls, groupId} = await setup({
    visible: [{url: image}], history: [image],
    recognize: async () => ({text: ++attempts === 1 ? '   ' : 'Recovered'}),
  });
  q.forceScan(); await settle();
  assert.equal(q.textByUrl.size, 0);
  q.forceScan(); await settle();
  assert.equal(calls.length, 2);
  assert.equal(q.combinedFor(groupId(image)), 'Recovered');
});

test('network failure can be retried and a successful result stays cached', async () => {
  const image = url('retry'); let attempts = 0;
  const {q, calls} = await setup({
    visible: [{url: image}], history: [image],
    recognize: async () => { if (++attempts === 1) throw Error('Failed to fetch'); return {text: 'Recovered'}; },
  });
  q.forceScan(); await settle();
  q.forceScan(); await settle();
  q.forceScan(); await settle();
  assert.equal(calls.length, 2);
});

test('offscreen OCR reruns blank recognition instead of returning a cached blank', async () => {
  let attempts = 0;
  const ctx = vm.createContext({
    chrome: {runtime: {sendMessage: async () => {}, onMessage: {addListener() {}}}},
    RC: {workerOptions: {}}, navigator: {hardwareConcurrency: 2},
    performance, crypto: require('node:crypto').webcrypto, AbortSignal, structuredClone,
    setTimeout, clearTimeout, setInterval() {},
    fetch: async () => new Response(new Uint8Array([1, 2, 3])),
    createImageBitmap: async () => ({width: 200, height: 100, close() {}}),
    Tesseract: {createScheduler: () => ({addWorker() {}, terminate: async () => {}}), createWorker: async () => ({})},
    RCOcrReady: Promise.resolve({ocrPipeline: async () => ({text: ++attempts === 1 ? '' : 'Recovered', ms: {}})}),
  });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/features/ocr/offscreen/offscreen.js'), 'utf8'), ctx);
  const job = {url: url('blank'), langs: 'eng', threads: 1, keepWarm: false, idle: 0};
  assert.equal((await ctx.enqueue(job)).text, '');
  assert.equal((await ctx.enqueue(job)).text, 'Recovered');
  assert.equal(attempts, 2);
});
