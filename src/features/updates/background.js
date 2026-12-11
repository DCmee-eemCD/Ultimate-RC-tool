// Service worker handler for opening the extension-owned updates page.

export async function handleUpdatesBackground(m, sender, extensionRoot) {
  if (m.op !== 'updates-open') return {handled: false};
  if (sender.frameId !== 0 || new URL(sender.url).origin !== 'https://fsc-edunext.fpt.edu.vn') {
    throw new Error('Invalid update sender');
  }
  await chrome.tabs.create({url: extensionRoot + 'updates.html', active: true});
  return {handled: true, result: undefined};
}
