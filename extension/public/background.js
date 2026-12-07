const MENU = "off-here";
const OWN = "own-here";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: OWN, title: "Separate settings for this site", type: "checkbox", contexts: ["action"], enabled: false }, () => void chrome.runtime.lastError);
  chrome.contextMenus.create({ id: MENU, title: "Turn off on this site", type: "checkbox", contexts: ["action"], enabled: false }, () => void chrome.runtime.lastError);
});

async function syncMenu(tabId) {
  let status = null;
  try {
    status = await chrome.tabs.sendMessage(tabId, { type: "status" });
  } catch {
    status = null;
  }
  chrome.contextMenus.update(MENU, { checked: !!status?.off, enabled: !!status }, () => void chrome.runtime.lastError);
  chrome.contextMenus.update(OWN, { checked: !!status?.own, enabled: !!status && !status.off }, () => void chrome.runtime.lastError);
}

chrome.tabs.onActivated.addListener(({ tabId }) => syncMenu(tabId));

chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (tab.active && info.status === "complete") syncMenu(tabId);
});

chrome.windows?.onFocusChanged?.addListener(() => {
  chrome.tabs.query({ active: true, lastFocusedWindow: true }).then(([tab]) => tab?.id && syncMenu(tab.id), () => {});
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab?.id) return;
  const message = info.menuItemId === MENU ? { type: "site", off: !!info.checked } : info.menuItemId === OWN ? { type: "own", own: !!info.checked } : null;
  if (!message) return;
  await chrome.tabs.sendMessage(tab.id, message).catch(() => {});
  syncMenu(tab.id);
});

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab?.id) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { type: "toggle" });
  } catch {
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["bridge.js"] });
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["page.js"], world: "MAIN" });
      await chrome.tabs.sendMessage(tab.id, { type: "toggle" });
    } catch {}
  }
});
