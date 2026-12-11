// Unit tests for exact L8 React fiber matching and source-first OCR bypass.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

const ROOT = path.resolve(__dirname, '../../../..');

(async () => {
  const {texCandidates, latexSourceOf, originalResult} = await import(
    pathToFileURL(path.join(ROOT, 'src/features/source-first/fiber-reader.js')).href
  );
  const {createOcrQueue} = await import(
    pathToFileURL(path.join(ROOT, 'src/features/ocr/page/ocr-queue.js')).href
  );

  const canvas = {object_key: 'correct-image', url: 'https://example.test/image'};
  const message = {role: 'assistant', content: 'Original $d = R$ ✨', metadata: {canvas}};
  const other = {role: 'assistant', content: 'WRONG MESSAGE', metadata: {canvas: {object_key: 'other'}}};
  const owner = {memoizedProps: {messages: [other, message]}};
  let fiber = owner;
  for (let i = 7; i >= 0; i--) fiber = {memoizedProps: i === 1 ? {canvas} : {}, return: fiber};
  const cont = {__reactFiber$test: fiber};

  let ocrCalls = 0;
  const localCfg = {sourceFirst: true, replaceBubble: false, autoCopy: false};
  const q = createOcrQueue({
    getCfg: () => localCfg,
    containers: () => [cont],
    urlOfContainer: () => canvas.url,
    resolveOriginal: u => originalResult(u, {
      sourceFirst: localCfg.sourceFirst,
      getContainers: () => [cont],
      getUrlOf: () => canvas.url,
    }),
    recoverOriginals: () => {},
    ocrUrl: async () => { ocrCalls++; return {text: 'OCR fallback'}; },
    toast: () => {},
    log: () => {},
    setClipboard: () => {},
  });

  assert.equal(texCandidates(cont)[0].path, 'L8.messages[matched].content');
  await q.runJob(canvas.url);
  assert.equal(ocrCalls, 0);
  assert.equal(q.textByUrl.get(canvas.url), message.content);

  owner.memoizedProps.messages.reverse();
  assert.equal(latexSourceOf(cont), message.content);

  message.content = '';
  message.beforeContent = 'USER ANSWER';
  message.metadata.question_block = {content: 'PARTIAL QUESTION'};
  await q.runJob(canvas.url);
  assert.equal(ocrCalls, 1);
  assert.equal(q.textByUrl.get(canvas.url), 'OCR fallback');

  message.content = 'Later original';
  assert.equal(latexSourceOf(cont), 'Later original');

  owner.memoizedProps.messages.push({...message});
  assert.equal(latexSourceOf(cont), null);
  owner.memoizedProps.messages.pop();

  localCfg.sourceFirst = false;
  await q.runJob(canvas.url);
  assert.equal(ocrCalls, 2);

  localCfg.sourceFirst = true;
  message.metadata.canvas = {object_key: 'different'};
  assert.equal(latexSourceOf(cont), null);

  console.log('PASS: exact L8 matching, reordering, original skips OCR, empty/partial fallback, late text, ambiguous/mismatched rejection, manual OCR mode.');
})().catch(e => { console.error(e); process.exitCode = 1; });
