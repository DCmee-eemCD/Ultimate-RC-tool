const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..', '..', '..');
const extensionId = 'test-backup-ext-id';
const extensionRoot = `chrome-extension://${extensionId}/`;
const backupUrl = extensionRoot + 'settings-backup.html';
const pageSender = {id: extensionId, url: 'https://fsc-edunext.fpt.edu.vn/course/1', frameId: 0};
const otherExtSender = {id: extensionId, url: extensionRoot + 'llm-settings.html', frameId: 0};
const backupSender = {id: extensionId, url: backupUrl, frameId: 0};

const endpointCtx = {URL};
vm.runInNewContext(
  fs.readFileSync(path.join(ROOT, 'src', 'features', 'assistant', 'shared', 'llm-endpoint.js'), 'utf8'),
  endpointCtx
);
const normalizeEndpoint = endpointCtx.RCEndpoint.normalize;

async function main() {
  const {DEFAULTS} = await import('../../../core/config/config.js');
  const {
    BACKUP_FORMAT,
    BACKUP_VERSION,
    VID_KEY,
    VID_LOCAL,
    LLM_KEY,
    buildBackupDoc,
    validateBackupDoc,
  } = await import('../schema.js');
  const {handleBackupBackground} = await import('../background.js');

  const store = Object.create(null);
  globalThis.RCEndpoint = {normalize: normalizeEndpoint};
  globalThis.chrome = {
    runtime: {
      id: extensionId,
      getURL: p => extensionRoot + p,
      getManifest: () => ({version: '5.0.0'}),
    },
    storage: {
      local: {
        get: async keys => {
          const out = {};
          const list = Array.isArray(keys) ? keys : [keys];
          for (const k of list) {
            if (Object.hasOwn(store, k)) out[k] = structuredClone(store[k]);
          }
          return out;
        },
        set: async values => {
          for (const [k, v] of Object.entries(values)) store[k] = structuredClone(v);
        },
      },
    },
  };

  // Unhandled op returns {handled: false}.
  assert.deepEqual(await handleBackupBackground({op: 'other'}, backupSender, extensionRoot), {handled: false});

  // Strict sender check.
  await assert.rejects(() => handleBackupBackground({op: 'settings-backup-export'}, pageSender, extensionRoot), /Untrusted sender/);
  await assert.rejects(() => handleBackupBackground({op: 'settings-backup-import', doc: {}}, pageSender, extensionRoot), /Untrusted sender/);
  await assert.rejects(() => handleBackupBackground({op: 'settings-backup-export'}, otherExtSender, extensionRoot), /Untrusted sender/);
  await assert.rejects(() => handleBackupBackground({op: 'settings-backup-import', doc: {}}, {id: 'other-id', url: backupUrl}, extensionRoot), /Untrusted sender/);

  // Export includes all 41 chatKit keys (39 DEFAULTS + musicUrl + themeBasePalette), video when rc-vid:local, and llm with key.
  const fakeVideo = 'data:video/mp4;base64,AAAA';
  store.chatKit = {
    ...DEFAULTS,
    primary: '#112233',
    consoleWidth: 480,
    consoleHeight: 700,
    imageThemeMode: 'light',
    bgImage: VID_LOCAL,
    autoFor: VID_LOCAL,
    ocrVie: false,
    ocrEng: true,
    ocrThreads: 4,
    hubIdle: 30,
    sourceFirst: true,
    wip: true, // Should normalize to false when sourceFirst is true.
    musicUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    themeBasePalette: {
      primary: '#112233',
      userBubble: '#223344',
      botBubble: '#334455',
      chatBg: '#445566',
      msgBg: '#556677',
      panelBg: '#667788',
      pageBg: '#778899',
    },
  };
  store[VID_KEY] = fakeVideo;
  store[LLM_KEY] = {
    endpoint: 'https://api.example.test/v1',
    model: 'gpt-test',
    key: 'sk-test-secret-123',
  };

  const exported = await handleBackupBackground({op: 'settings-backup-export'}, backupSender, extensionRoot);
  assert.equal(exported.handled, true);
  const doc = exported.result;
  assert.equal(doc.format, BACKUP_FORMAT);
  assert.equal(doc.version, BACKUP_VERSION);
  assert.equal(doc.appVersion, '5.0.0');
  assert.equal(typeof doc.exportedAt, 'string');
  assert.equal(Object.keys(doc.settings).length, Object.keys(DEFAULTS).length + 2);
  assert.equal(doc.settings.primary, '#112233');
  assert.equal(doc.settings.musicUrl, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.deepEqual(doc.settings.themeBasePalette, store.chatKit.themeBasePalette);
  assert.equal(doc.settings.wip, false);
  assert.equal(doc.video, fakeVideo);
  assert.deepEqual(doc.llm, {
    endpoint: 'https://api.example.test/v1',
    model: 'gpt-test',
    key: 'sk-test-secret-123',
  });

  // Export without local video omits doc.video.
  const noVideoDoc = buildBackupDoc({
    chatKit: {...DEFAULTS, bgImage: ''},
    video: fakeVideo,
    llm: {endpoint: '', model: 'm', key: ''},
    appVersion: '5.0.0',
  });
  assert.equal(noVideoDoc.video, undefined);
  assert.deepEqual(noVideoDoc.llm, {endpoint: '', model: 'm', key: ''});

  // Wipe storage and import exported doc.
  store.chatKit = {...DEFAULTS};
  store[VID_KEY] = '';
  store[LLM_KEY] = {};
  const imported = await handleBackupBackground({op: 'settings-backup-import', doc}, backupSender, extensionRoot);
  assert.deepEqual(imported, {handled: true, result: {imported: true, hasLlm: true, hasKey: true}});
  assert.equal(store.chatKit.primary, '#112233');
  assert.equal(store.chatKit.consoleWidth, 480);
  assert.equal(store.chatKit.musicUrl, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(store.chatKit.wip, false);
  assert.equal(store[VID_KEY], fakeVideo);
  assert.deepEqual(store[LLM_KEY], {
    endpoint: 'https://api.example.test/v1',
    model: 'gpt-test',
    key: 'sk-test-secret-123',
  });

  // Importing doc without llm preserves existing rcLlmConfig.
  const withoutLlm = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    settings: {primary: '#abcdef', sourceFirst: false, wip: true},
  };
  const importedNoLlm = await handleBackupBackground({op: 'settings-backup-import', doc: withoutLlm}, backupSender, extensionRoot);
  assert.deepEqual(importedNoLlm, {handled: true, result: {imported: true, hasLlm: false, hasKey: false}});
  assert.equal(store.chatKit.primary, '#abcdef');
  assert.equal(store.chatKit.wip, true);
  assert.equal(store[LLM_KEY].key, 'sk-test-secret-123');

  // Importing doc with blank endpoint and empty key clears stored key.
  const blankLlmDoc = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    settings: {primary: '#000000'},
    llm: {endpoint: '', model: 'model-only', key: ''},
  };
  const importedBlankLlm = await handleBackupBackground({op: 'settings-backup-import', doc: blankLlmDoc}, backupSender, extensionRoot);
  assert.deepEqual(importedBlankLlm, {handled: true, result: {imported: true, hasLlm: true, hasKey: false}});
  assert.deepEqual(store[LLM_KEY], {endpoint: '', model: 'model-only'});
  assert.equal(Object.hasOwn(store[LLM_KEY], 'key'), false);

  // Validation rejections.
  const badCases = [
    null,
    {format: 'ultimate-rc-theme', version: 1, settings: {}},
    {format: BACKUP_FORMAT, version: 2, settings: {}},
    {format: BACKUP_FORMAT, version: 1, settings: {}, extra: 1},
    {format: BACKUP_FORMAT, version: 1, settings: {unknownKey: true}},
    {format: BACKUP_FORMAT, version: 1, settings: {primary: 'red'}},
    {format: BACKUP_FORMAT, version: 1, settings: {consoleWidth: 9999}},
    {format: BACKUP_FORMAT, version: 1, settings: {ocrThreads: 2.5}},
    {format: BACKUP_FORMAT, version: 1, settings: {musicUrl: 'http://youtube.com/watch?v=dQw4w9WgXcQ'}},
    {format: BACKUP_FORMAT, version: 1, settings: {bgImage: ''}, video: fakeVideo},
    {format: BACKUP_FORMAT, version: 1, settings: {bgImage: VID_LOCAL}},
    {format: BACKUP_FORMAT, version: 1, settings: {themeBasePalette: {primary: 'bad'}}},
    {format: BACKUP_FORMAT, version: 1, settings: {}, llm: {endpoint: 'ftp://bad.test', model: 'm', key: ''}},
    {format: BACKUP_FORMAT, version: 1, settings: {}, llm: {endpoint: '', model: 'm', key: 'line1\nline2'}},
    {format: BACKUP_FORMAT, version: 1, settings: {}, llm: {endpoint: '', model: 'm', key: 'k', extra: 1}},
  ];
  for (const bad of badCases) {
    assert.throws(() => validateBackupDoc(bad, normalizeEndpoint));
  }

  console.log('PASS: backup schema, sender isolation, full settings + AI key export/import, and validation guards.');
}

main().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
