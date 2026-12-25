// CleanMark MV3 Background Service Worker
// Ephemeral by design: all preferences live in chrome.storage.local.

const DEFAULT_SETTINGS = {
  theme: 'obsidian',
  fontFamily: 'serif',
  fontSize: 18,
  columnWidth: 'comfort',
  includeFrontmatter: false,
  includeLinks: true,
  includeImages: true
};

chrome.runtime.onInstalled.addListener(async () => {
  const current = await chrome.storage.local.get('cleanmarkSettings');
  if (!current.cleanmarkSettings) {
    await chrome.storage.local.set({ cleanmarkSettings: DEFAULT_SETTINGS });
  }

  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'cleanmark-copy-md',
      title: 'CleanMark: Copy Page as Clean Markdown',
      contexts: ['page', 'selection']
    });
    chrome.contextMenus.create({
      id: 'cleanmark-toggle-reader',
      title: 'CleanMark: Open Distraction-Free Reader',
      contexts: ['page']
    });
  });
});

async function runPageAction(tabId, action) {
  if (!tabId) return;
  const { cleanmarkSettings } = await chrome.storage.local.get('cleanmarkSettings');
  const settings = { ...DEFAULT_SETTINGS, ...(cleanmarkSettings || {}) };

  await chrome.scripting.executeScript({
    target: { tabId },
    files: ['content/page-bridge.js']
  });

  await chrome.tabs.sendMessage(tabId, { type: action, settings });
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab?.id) return;
  try {
    if (info.menuItemId === 'cleanmark-copy-md') {
      await runPageAction(tab.id, 'CLEANMARK_COPY_MD');
    } else if (info.menuItemId === 'cleanmark-toggle-reader') {
      await runPageAction(tab.id, 'CLEANMARK_TOGGLE_READER');
    }
  } catch (err) {
    console.warn('CleanMark action failed on restricted page:', err);
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  try {
    if (command === 'toggle-reader') {
      await runPageAction(tab.id, 'CLEANMARK_TOGGLE_READER');
    } else if (command === 'copy-markdown') {
      await runPageAction(tab.id, 'CLEANMARK_COPY_MD');
    }
  } catch (err) {
    console.warn('CleanMark shortcut failed on restricted page:', err);
  }
});
