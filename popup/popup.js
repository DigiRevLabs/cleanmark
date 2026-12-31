const DEFAULT_SETTINGS = {
  theme: 'obsidian',
  fontFamily: 'serif',
  fontSize: 18,
  columnWidth: 'comfort',
  includeFrontmatter: false,
  includeLinks: true,
  includeImages: true
};

const els = {
  tokenBadge: document.getElementById('tokenBadge'),
  pageTitle: document.getElementById('pageTitle'),
  pageMeta: document.getElementById('pageMeta'),
  mdPreview: document.getElementById('mdPreview'),
  statusMsg: document.getElementById('statusMsg'),
  copyMdBtn: document.getElementById('copyMdBtn'),
  readerBtn: document.getElementById('readerBtn'),
  downloadBtn: document.getElementById('downloadBtn'),
  optFrontmatter: document.getElementById('optFrontmatter'),
  optLinks: document.getElementById('optLinks'),
  optImages: document.getElementById('optImages'),
  themePills: document.getElementById('themePills')
};

let currentSettings = { ...DEFAULT_SETTINGS };
let latestExtract = null;
let activeTabId = null;
let statusTimer = null;

function showStatus(msg, isError = false) {
  els.statusMsg.textContent = msg;
  els.statusMsg.classList.toggle('error', isError);
  els.statusMsg.classList.remove('hidden');
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => els.statusMsg.classList.add('hidden'), 2600);
}

async function loadSettings() {
  const { cleanmarkSettings } = await chrome.storage.local.get('cleanmarkSettings');
  currentSettings = { ...DEFAULT_SETTINGS, ...(cleanmarkSettings || {}) };
  els.optFrontmatter.checked = !!currentSettings.includeFrontmatter;
  els.optLinks.checked = currentSettings.includeLinks !== false;
  els.optImages.checked = currentSettings.includeImages !== false;
  updateThemeButtons();
}

async function saveSettings() {
  await chrome.storage.local.set({ cleanmarkSettings: currentSettings });
}

function updateThemeButtons() {
  for (const btn of els.themePills.querySelectorAll('.pill')) {
    btn.classList.toggle('active', btn.dataset.theme === currentSettings.theme);
  }
}

async function ensureBridgeAndExtract() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    els.pageTitle.textContent = 'No active tab';
    els.mdPreview.textContent = 'Open a standard webpage to extract clean Markdown.';
    return;
  }
  activeTabId = tab.id;

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content/page-bridge.js']
    });
    const res = await chrome.tabs.sendMessage(tab.id, {
      type: 'CLEANMARK_EXTRACT',
      settings: currentSettings
    });
    if (!res?.ok) throw new Error('Could not extract page');
    latestExtract = res;
    els.pageTitle.textContent = res.title || tab.title || 'Current Page';
    els.pageMeta.textContent = `${res.siteName || 'Web'} • ${res.stats.words.toLocaleString()} words • ${res.stats.readingMinutes} min read`;
    els.tokenBadge.textContent = `~${res.stats.estimatedTokens.toLocaleString()} TOK`;
    els.mdPreview.textContent = res.markdown.slice(0, 2400);
  } catch {
    els.pageTitle.textContent = 'Restricted Browser Page';
    els.pageMeta.textContent = 'Chrome blocks extensions on chrome:// and Web Store pages.';
    els.tokenBadge.textContent = 'UNAVAILABLE';
    els.mdPreview.textContent = 'Navigate to any article, docs page, or blog post to copy clean Markdown or open Reader Mode.';
    els.copyMdBtn.disabled = true;
    els.readerBtn.disabled = true;
    els.downloadBtn.disabled = true;
  }
}

els.copyMdBtn.addEventListener('click', async () => {
  if (!latestExtract) return;
  try {
    await navigator.clipboard.writeText(latestExtract.markdown);
    showStatus(`Copied ${latestExtract.stats.words.toLocaleString()} words (~${latestExtract.stats.estimatedTokens.toLocaleString()} tokens)`);
  } catch {
    showStatus('Clipboard permission denied', true);
  }
});

els.readerBtn.addEventListener('click', async () => {
  if (!activeTabId) return;
  try {
    const res = await chrome.tabs.sendMessage(activeTabId, {
      type: 'CLEANMARK_TOGGLE_READER',
      settings: currentSettings
    });
    showStatus(res?.open ? 'Reader Mode opened (Esc to exit)' : 'Reader Mode closed');
    window.close();
  } catch {
    showStatus('Could not toggle Reader Mode on this tab', true);
  }
});

els.downloadBtn.addEventListener('click', () => {
  if (!latestExtract) return;
  const blob = new Blob([latestExtract.markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = latestExtract.filename || 'article.md';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showStatus(`Saved ${latestExtract.filename}`);
});

for (const [el, key] of [
  [els.optFrontmatter, 'includeFrontmatter'],
  [els.optLinks, 'includeLinks'],
  [els.optImages, 'includeImages']
]) {
  el.addEventListener('change', async () => {
    currentSettings[key] = el.checked;
    await saveSettings();
    await ensureBridgeAndExtract();
  });
}

els.themePills.addEventListener('click', async (e) => {
  const btn = e.target.closest('.pill');
  if (!btn) return;
  currentSettings.theme = btn.dataset.theme;
  updateThemeButtons();
  await saveSettings();
});

(async () => {
  await loadSettings();
  await ensureBridgeAndExtract();
})();
