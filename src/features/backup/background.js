// Service worker handler for full-settings backup export/import (strict extension-page sender only).
import {buildBackupDoc, validateBackupDoc, VID_KEY, LLM_KEY} from './schema.js';

const BACKUP_PAGE = 'settings-backup.html';

export async function handleBackupBackground(m, sender, extensionRoot) {
  if (m?.op !== 'settings-backup-export' && m?.op !== 'settings-backup-import') {
    return {handled: false};
  }
  if (sender?.id !== chrome.runtime.id || sender.url !== extensionRoot + BACKUP_PAGE) {
    throw new Error('Untrusted sender');
  }

  const normalizeEndpoint = globalThis.RCEndpoint?.normalize;

  if (m.op === 'settings-backup-export') {
    const stored = await chrome.storage.local.get(['chatKit', VID_KEY, LLM_KEY]);
    const doc = buildBackupDoc({
      chatKit: stored?.chatKit,
      video: stored?.[VID_KEY] || '',
      llm: stored?.[LLM_KEY],
      appVersion: chrome.runtime.getManifest?.()?.version || '',
    });
    validateBackupDoc(doc, normalizeEndpoint);
    return {handled: true, result: doc};
  }

  const parsed = validateBackupDoc(m.doc, normalizeEndpoint);
  const toSave = {
    chatKit: parsed.settings,
    [VID_KEY]: parsed.video || '',
  };
  if (parsed.llm !== null) {
    toSave[LLM_KEY] = parsed.llm.key
      ? {endpoint: parsed.llm.endpoint, model: parsed.llm.model, key: parsed.llm.key}
      : {endpoint: parsed.llm.endpoint, model: parsed.llm.model};
  }
  await chrome.storage.local.set(toSave);
  return {
    handled: true,
    result: {
      imported: true,
      hasLlm: parsed.llm !== null,
      hasKey: Boolean(parsed.llm?.key),
    },
  };
}
