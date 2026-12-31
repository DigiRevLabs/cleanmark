(() => {
  if (window.__cleanmarkBridgeInstalled) return;
  window.__cleanmarkBridgeInstalled = true;

  const NOISE_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'IFRAME', 'SVG', 'CANVAS',
    'NAV', 'ASIDE', 'FOOTER', 'FORM', 'BUTTON', 'INPUT', 'SELECT',
    'TEXTAREA', 'DIALOG', 'TEMPLATE', 'AUDIO', 'VIDEO', 'OBJECT', 'EMBED'
  ]);

  const NOISE_PATTERN = /(cookie|consent|gdpr|banner|newsletter|subscribe|signup|sign-up|popup|modal|advert|ad-slot|adsbox|sponsor|promo|social-share|share-bar|share-buttons|related-posts|recommended|comments|comment-section|disqus|sidebar|rail|breadcrumb|pagination|toc-drawer|sticky-bar|floating-bar|paywall)/i;

  function isNoiseElement(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = (el.tagName || '').toUpperCase();
    if (NOISE_TAGS.has(tag)) return true;
    const role = (el.getAttribute('role') || '').toLowerCase();
    if (['navigation', 'banner', 'contentinfo', 'complementary', 'search', 'dialog', 'alertdialog'].includes(role)) {
      return true;
    }
    if (el.getAttribute('aria-hidden') === 'true' || el.hasAttribute('hidden')) return true;
    const idAndClass = `${el.id || ''} ${typeof el.className === 'string' ? el.className : ''}`;
    if (idAndClass.trim() && NOISE_PATTERN.test(idAndClass)) {
      if (tag === 'ARTICLE' || tag === 'MAIN' || tag === 'BODY') return false;
      return true;
    }
    return false;
  }

  function resolveUrl(rawUrl, baseUrl) {
    if (!rawUrl) return '';
    const trimmed = String(rawUrl).trim();
    if (!trimmed || trimmed.startsWith('javascript:') || trimmed.startsWith('data:') || trimmed.startsWith('#')) return '';
    try { return new URL(trimmed, baseUrl).href; } catch { return trimmed; }
  }

  function detectLang(node) {
    if (!node) return '';
    const cls = `${typeof node.className === 'string' ? node.className : ''} ${node.getAttribute?.('data-language') || ''} ${node.getAttribute?.('data-lang') || ''}`;
    const m = cls.match(/(?:language-|lang-|highlight-)([a-z0-9+#._-]+)/i);
    return m ? m[1].toLowerCase() : '';
  }

  function serializeChildren(node, opts, ctx = {}) {
    let out = '';
    for (const c of node.childNodes || []) out += nodeToMd(c, opts, ctx);
    return out;
  }

  function convertTable(table, opts) {
    const rows = [];
    const collect = (n) => {
      for (const c of n.childNodes || []) {
        if (c.nodeType !== 1) continue;
        const t = c.tagName.toUpperCase();
        if (t === 'TR') {
          const cells = [];
          for (const cell of c.childNodes || []) {
            if (cell.nodeType === 1 && (cell.tagName.toUpperCase() === 'TD' || cell.tagName.toUpperCase() === 'TH')) {
              const txt = serializeChildren(cell, opts, { inInline: true }).trim().replace(/\n+/g, ' ').replace(/\|/g, '\\|');
              cells.push(txt || ' ');
            }
          }
          if (cells.length) rows.push(cells);
        } else if (t === 'THEAD' || t === 'TBODY' || t === 'TFOOT') {
          collect(c);
        }
      }
    };
    collect(table);
    if (!rows.length) return '';
    const cols = Math.max(...rows.map((r) => r.length));
    const pad = (r) => {
      const copy = [...r];
      while (copy.length < cols) copy.push(' ');
      return `| ${copy.join(' | ')} |`;
    };
    return `\n\n${[pad(rows[0]), `| ${Array(cols).fill('---').join(' | ')} |`, ...rows.slice(1).map(pad)].join('\n')}\n\n`;
  }

  function serializeList(listNode, opts, depth) {
    const ordered = listNode.tagName.toUpperCase() === 'OL';
    let idx = Number(listNode.getAttribute('start')) || 1;
    const indent = '  '.repeat(depth);
    const lines = [];
    for (const c of listNode.childNodes || []) {
      if (c.nodeType !== 1 || c.tagName.toUpperCase() !== 'LI') continue;
      const bullet = ordered ? `${idx++}. ` : '- ';
      let text = '';
      const nested = [];
      for (const lc of c.childNodes || []) {
        if (lc.nodeType === 1 && (lc.tagName.toUpperCase() === 'UL' || lc.tagName.toUpperCase() === 'OL')) {
          nested.push(serializeList(lc, opts, depth + 1));
        } else {
          text += nodeToMd(lc, opts, { inInline: true, listDepth: depth });
        }
      }
      const clean = text.replace(/\s*\n+\s*/g, ' ').trim();
      if (clean) lines.push(`${indent}${bullet}${clean}`);
      for (const n of nested) {
        const tight = n.replace(/^\n+|\n+$/g, '');
        if (tight) lines.push(tight);
      }
    }
    return lines.length ? `\n${lines.join('\n')}\n` : '';
  }

  function nodeToMd(node, opts, ctx = {}) {
    if (!node) return '';
    if (node.nodeType === 3) {
      const raw = node.nodeValue || '';
      return ctx.inPre ? raw : raw.replace(/\s+/g, ' ');
    }
    if (node.nodeType !== 1 || isNoiseElement(node)) return '';
    const tag = node.tagName.toUpperCase();
    switch (tag) {
      case 'H1': case 'H2': case 'H3': case 'H4': case 'H5': case 'H6': {
        const lvl = Number(tag[1]);
        const t = serializeChildren(node, opts, { inInline: true }).trim();
        return t ? `\n\n${'#'.repeat(lvl)} ${t}\n\n` : '';
      }
      case 'P': {
        const t = serializeChildren(node, opts, { inInline: true }).trim();
        return t ? `\n\n${t}\n\n` : '';
      }
      case 'BR': return ctx.inInline ? '  \n' : '\n';
      case 'HR': return '\n\n---\n\n';
      case 'STRONG': case 'B': {
        const t = serializeChildren(node, opts, { inInline: true }).trim();
        return t ? `**${t}**` : '';
      }
      case 'EM': case 'I': {
        const t = serializeChildren(node, opts, { inInline: true }).trim();
        return t ? `*${t}*` : '';
      }
      case 'DEL': case 'S': {
        const t = serializeChildren(node, opts, { inInline: true }).trim();
        return t ? `~~${t}~~` : '';
      }
      case 'CODE': {
        if (ctx.inPre) return node.textContent || '';
        const t = (node.textContent || '').trim();
        if (!t) return '';
        const fence = t.includes('`') ? '``' : '`';
        return `${fence}${t}${fence}`;
      }
      case 'PRE': {
        const codeEl = Array.from(node.childNodes || []).find((c) => c.nodeType === 1 && c.tagName.toUpperCase() === 'CODE');
        const lang = detectLang(codeEl) || detectLang(node);
        const raw = ((codeEl ? codeEl.textContent : node.textContent) || '').replace(/^\n+|\n+$/g, '');
        if (!raw) return '';
        const fence = raw.includes('```') ? '~~~~' : '```';
        return `\n\n${fence}${lang}\n${raw}\n${fence}\n\n`;
      }
      case 'BLOCKQUOTE': {
        const inner = serializeChildren(node, opts, {}).trim();
        if (!inner) return '';
        return `\n\n${inner.split('\n').map((l) => (l.trim() ? `> ${l}` : '>')).join('\n')}\n\n`;
      }
      case 'A': {
        const t = serializeChildren(node, opts, { inInline: true }).trim();
        if (!t) return '';
        if (!opts.includeLinks) return t;
        const href = resolveUrl(node.getAttribute('href'), opts.baseUrl);
        return href ? `[${t}](${href})` : t;
      }
      case 'IMG': {
        if (!opts.includeImages) return '';
        const src = resolveUrl(node.getAttribute('src') || node.getAttribute('data-src'), opts.baseUrl);
        if (!src) return '';
        const alt = (node.getAttribute('alt') || '').trim().replace(/[\[\]]/g, '');
        return `\n\n![${alt}](${src})\n\n`;
      }
      case 'UL': case 'OL': return `\n${serializeList(node, opts, ctx.listDepth || 0)}\n`;
      case 'TABLE': return convertTable(node, opts);
      default: return serializeChildren(node, opts, ctx);
    }
  }

  function pickRoot() {
    const selectors = ['article', 'main article', '[role="main"] article', 'main', '[role="main"]', '.post-content', '.article-content', '.entry-content', '.markdown-body', '#content'];
    let best = null;
    let bestScore = 0;
    for (const sel of selectors) {
      for (const el of document.querySelectorAll(sel)) {
        if (isNoiseElement(el)) continue;
        const len = (el.textContent || '').trim().length;
        const blocks = el.querySelectorAll('p, pre, li, h2, h3').length;
        const linkLen = Array.from(el.querySelectorAll('a')).reduce((s, a) => s + (a.textContent || '').trim().length, 0);
        const score = len * (1 - Math.min(0.85, len > 0 ? linkLen / len : 1)) + blocks * 80;
        if (score > bestScore && len >= 180) {
          bestScore = score;
          best = el;
        }
      }
      if (best && bestScore > 900) break;
    }
    return best || document.body;
  }

  function extractPage(settings) {
    const getMeta = (names) => {
      for (const n of names) {
        const el = document.querySelector(`meta[property="${n}"]`) || document.querySelector(`meta[name="${n}"]`);
        const val = el?.getAttribute('content')?.trim();
        if (val) return val;
      }
      return '';
    };
    const h1 = document.querySelector('article h1, main h1, h1')?.textContent?.trim() || '';
    const title = h1 || getMeta(['og:title', 'twitter:title']) || document.title || 'Untitled Page';
    const author = getMeta(['author', 'article:author']);
    const siteName = getMeta(['og:site_name']) || location.hostname.replace(/^www\./, '');
    const publishedAt = getMeta(['article:published_time', 'datePublished']) || document.querySelector('time[datetime]')?.getAttribute('datetime') || '';
    const url = location.href;

    const root = pickRoot();
    const bodyMd = nodeToMd(root, {
      baseUrl: url,
      includeLinks: settings.includeLinks !== false,
      includeImages: settings.includeImages !== false
    }).replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

    const parts = [];
    if (settings.includeFrontmatter) {
      const fm = ['---', `title: "${title.replace(/"/g, '\\"')}"`, `source: "${url}"`];
      if (author) fm.push(`author: "${author.replace(/"/g, '\\"')}"`);
      if (siteName) fm.push(`site: "${siteName.replace(/"/g, '\\"')}"`);
      if (publishedAt) fm.push(`published: "${publishedAt}"`);
      fm.push(`clipped_at: "${new Date().toISOString()}"`, '---');
      parts.push(fm.join('\n'));
    }
    if (!/^#\s+/m.test(bodyMd.split('\n')[0] || '')) {
      parts.push(`# ${title}`);
    }
    if (!settings.includeFrontmatter) {
      const meta = [author ? `By ${author}` : '', siteName, `[Source](${url})`].filter(Boolean).join(' • ');
      parts.push(`> ${meta}`);
    }
    if (bodyMd) parts.push(bodyMd);

    const markdown = parts.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
    const words = markdown.replace(/[#>*_`[\]()]/g, ' ').split(/\s+/).filter(Boolean).length;
    const estimatedTokens = Math.max(1, Math.ceil(markdown.length / 4));
    const readingMinutes = Math.max(1, Math.ceil(words / 220));
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64) || 'cleanmark-article';

    return {
      title,
      author,
      siteName,
      publishedAt,
      url,
      markdown,
      filename: `${slug}.md`,
      stats: { words, chars: markdown.length, estimatedTokens, readingMinutes },
      rootNode: root
    };
  }

  function showToast(text) {
    const existing = document.getElementById('__cleanmark_toast_host');
    if (existing) existing.remove();
    const host = document.createElement('div');
    host.id = '__cleanmark_toast_host';
    host.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:2147483647;pointer-events:none;';
    const shadow = host.attachShadow({ mode: 'open' });
    const pill = document.createElement('div');
    pill.textContent = text;
    pill.style.cssText = 'background:#09090B;color:#FAFAFA;border:1px solid rgba(34,211,238,0.35);padding:9px 15px;border-radius:999px;font:500 12px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;box-shadow:0 10px 28px rgba(0,0,0,0.45);';
    shadow.appendChild(pill);
    document.documentElement.appendChild(host);
    setTimeout(() => host.remove(), 2200);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    }
  }

  function downloadMarkdown(filename, content) {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function sanitizeCleanFragment(rootNode) {
    const clone = rootNode.cloneNode(true);
    const walk = (node) => {
      for (const child of Array.from(node.childNodes || [])) {
        if (child.nodeType === 1) {
          if (isNoiseElement(child)) {
            child.remove();
          } else {
            // Strip inline styles/events to prevent layout hijacking
            child.removeAttribute('style');
            for (const attr of Array.from(child.attributes || [])) {
              if (attr.name.toLowerCase().startsWith('on')) child.removeAttribute(attr.name);
            }
            if (child.tagName.toUpperCase() === 'A') {
              const resolved = resolveUrl(child.getAttribute('href'), location.href);
              if (resolved) {
                child.setAttribute('href', resolved);
                child.setAttribute('target', '_blank');
                child.setAttribute('rel', 'noopener noreferrer');
              }
            }
            if (child.tagName.toUpperCase() === 'IMG') {
              const resolved = resolveUrl(child.getAttribute('src') || child.getAttribute('data-src'), location.href);
              if (resolved) child.setAttribute('src', resolved);
              else child.remove();
            }
            walk(child);
          }
        }
      }
    };
    walk(clone);
    return clone;
  }

  const READER_HOST_ID = '__cleanmark_reader_overlay';

  function closeReader() {
    const existing = document.getElementById(READER_HOST_ID);
    if (existing) {
      existing.remove();
      document.documentElement.style.overflow = '';
      return true;
    }
    return false;
  }

  function toggleReader(settings) {
    if (closeReader()) return { open: false };

    const extracted = extractPage(settings);
    const host = document.createElement('div');
    host.id = READER_HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483646;';
    const shadow = host.attachShadow({ mode: 'open' });

    const themes = {
      obsidian: { bg: '#09090B', surface: '#111114', text: '#FAFAFA', muted: '#71717A', accent: '#22D3EE', border: 'rgba(255,255,255,0.08)' },
      paper:    { bg: '#FFFFFF', surface: '#FAFAFA', text: '#09090B', muted: '#71717A', accent: '#0E7490', border: 'rgba(9,9,11,0.08)' },
      sepia:    { bg: '#F6EFE2', surface: '#FCF8F0', text: '#2E2418', muted: '#705D47', accent: '#B45309', border: 'rgba(90,65,30,0.14)' },
      nord:     { bg: '#181C24', surface: '#202632', text: '#ECEFF4', muted: '#9AA7BD', accent: '#88C0D0', border: 'rgba(255,255,255,0.08)' }
    };

    const widths = { narrow: '620px', comfort: '720px', wide: '860px' };
    const fonts = {
      serif: 'Georgia, "Iowan Old Style", "Palatino Linotype", serif',
      sans: '-apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif',
      mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
    };

    const state = {
      theme: themes[settings.theme] ? settings.theme : 'obsidian',
      fontFamily: fonts[settings.fontFamily] ? settings.fontFamily : 'serif',
      fontSize: Math.min(24, Math.max(15, Number(settings.fontSize) || 18)),
      columnWidth: widths[settings.columnWidth] ? settings.columnWidth : 'comfort'
    };

    const style = document.createElement('style');
    style.textContent = `
      * { box-sizing: border-box; }
      .shell { position:fixed; inset:0; overflow-y:auto; transition: background 0.2s ease, color 0.2s ease; }
      .progress { position:fixed; top:0; left:0; height:3px; width:0%; z-index:10; transition: width 0.08s linear; }
      .topbar { position:sticky; top:0; z-index:5; display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 20px; backdrop-filter:blur(14px); border-bottom:1px solid var(--border); background:color-mix(in srgb, var(--bg) 88%, transparent); font-family:-apple-system,BlinkMacSystemFont,sans-serif; }
      .brand { display:flex; align-items:center; gap:8px; font:700 11px/1 ui-monospace,monospace; letter-spacing:0.14em; color:var(--accent); }
      .brand a { color:var(--muted); text-decoration:none; font-weight:500; letter-spacing:0.04em; }
      .controls { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
      .btn { cursor:pointer; border:1px solid var(--border); background:var(--surface); color:var(--text); border-radius:8px; padding:6px 10px; font:600 11.5px/1 -apple-system,sans-serif; }
      .btn:hover { border-color:var(--accent); }
      .btn-primary { background:var(--text); color:var(--bg); border-color:transparent; font-weight:600; }
      .swatch { width:18px; height:18px; border-radius:50%; border:2px solid transparent; cursor:pointer; }
      .swatch.active { border-color:var(--accent); transform:scale(1.1); }
      .article-wrap { margin:0 auto; padding:42px 24px 96px; }
      .meta { font:500 12px/1.6 ui-monospace,monospace; color:var(--muted); margin-bottom:24px; padding-bottom:16px; border-bottom:1px solid var(--border); }
      h1.title { font-size:2.1em; line-height:1.18; letter-spacing:-0.025em; margin:0 0 14px; }
      .content { line-height:1.78; font-size:var(--font-size); font-family:var(--font-family); }
      .content h1, .content h2, .content h3, .content h4 { line-height:1.25; margin:1.6em 0 0.6em; font-family:-apple-system,BlinkMacSystemFont,sans-serif; }
      .content p { margin:0 0 1.2em; }
      .content a { color:var(--accent); text-underline-offset:3px; }
      .content img { max-width:100%; height:auto; border-radius:10px; margin:18px 0; display:block; }
      .content pre { overflow-x:auto; padding:14px 16px; border-radius:10px; background:var(--surface); border:1px solid var(--border); font:13px/1.6 ui-monospace,monospace; margin:18px 0; }
      .content code { font-family:ui-monospace,monospace; font-size:0.88em; background:var(--surface); padding:2px 5px; border-radius:4px; }
      .content pre code { background:transparent; padding:0; }
      .content blockquote { margin:18px 0; padding:10px 16px; border-left:3px solid var(--accent); background:var(--surface); border-radius:0 8px 8px 0; color:var(--muted); }
      .content ul, .content ol { padding-left:1.5em; margin:0 0 1.2em; }
      .content li { margin:0.35em 0; }
      .content table { width:100%; border-collapse:collapse; margin:18px 0; font-size:0.9em; }
      .content th, .content td { border:1px solid var(--border); padding:8px 10px; text-align:left; }
    `;

    const shell = document.createElement('div');
    shell.className = 'shell';

    const progress = document.createElement('div');
    progress.className = 'progress';

    const topbar = document.createElement('div');
    topbar.className = 'topbar';

    const brand = document.createElement('div');
    brand.className = 'brand';
    const titleSpan = document.createElement('span');
    titleSpan.textContent = 'CLEANMARK READER';
    const byLink = document.createElement('a');
    byLink.href = 'https://digirevlabs.com';
    byLink.target = '_blank';
    byLink.rel = 'noopener noreferrer';
    byLink.textContent = 'by DigiRevLabs';
    brand.append(titleSpan, byLink);

    const controls = document.createElement('div');
    controls.className = 'controls';

    const themeSwatches = [];
    for (const [key, color] of [['obsidian', '#09090B'], ['paper', '#FFFFFF'], ['sepia', '#F6EFE2'], ['nord', '#181C24']]) {
      const sw = document.createElement('button');
      sw.className = 'swatch';
      sw.style.background = color;
      sw.title = `Theme: ${key}`;
      sw.addEventListener('click', () => {
        state.theme = key;
        applyTheme();
        persist();
      });
      themeSwatches.push({ key, el: sw });
      controls.appendChild(sw);
    }

    const fontBtn = document.createElement('button');
    fontBtn.className = 'btn';
    fontBtn.addEventListener('click', () => {
      const order = ['serif', 'sans', 'mono'];
      state.fontFamily = order[(order.indexOf(state.fontFamily) + 1) % order.length];
      applyTheme();
      persist();
    });

    const minusBtn = document.createElement('button');
    minusBtn.className = 'btn';
    minusBtn.textContent = 'A-';
    minusBtn.addEventListener('click', () => {
      state.fontSize = Math.max(15, state.fontSize - 1);
      applyTheme();
      persist();
    });

    const plusBtn = document.createElement('button');
    plusBtn.className = 'btn';
    plusBtn.textContent = 'A+';
    plusBtn.addEventListener('click', () => {
      state.fontSize = Math.min(24, state.fontSize + 1);
      applyTheme();
      persist();
    });

    const copyBtn = document.createElement('button');
    copyBtn.className = 'btn btn-primary';
    copyBtn.textContent = 'Copy Markdown';
    copyBtn.addEventListener('click', async () => {
      await copyText(extracted.markdown);
      copyBtn.textContent = 'Copied!';
      setTimeout(() => { copyBtn.textContent = 'Copy Markdown'; }, 1600);
    });

    const dlBtn = document.createElement('button');
    dlBtn.className = 'btn';
    dlBtn.textContent = 'Download .md';
    dlBtn.addEventListener('click', () => downloadMarkdown(extracted.filename, extracted.markdown));

    const closeBtn = document.createElement('button');
    closeBtn.className = 'btn';
    closeBtn.textContent = 'Esc ✕';
    closeBtn.addEventListener('click', closeReader);

    controls.append(fontBtn, minusBtn, plusBtn, copyBtn, dlBtn, closeBtn);
    topbar.append(brand, controls);

    const wrap = document.createElement('article');
    wrap.className = 'article-wrap';

    const h1 = document.createElement('h1');
    h1.className = 'title';
    h1.textContent = extracted.title;

    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.textContent = [
      extracted.siteName,
      extracted.author ? `By ${extracted.author}` : '',
      `${extracted.stats.words.toLocaleString()} words`,
      `${extracted.stats.readingMinutes} min read`,
      `~${extracted.stats.estimatedTokens.toLocaleString()} AI tokens`
    ].filter(Boolean).join(' • ');

    const content = document.createElement('div');
    content.className = 'content';
    content.appendChild(sanitizeCleanFragment(extracted.rootNode));

    wrap.append(h1, meta, content);
    shell.append(progress, topbar, wrap);
    shadow.append(style, shell);

    function applyTheme() {
      const t = themes[state.theme];
      shell.style.setProperty('--bg', t.bg);
      shell.style.setProperty('--surface', t.surface);
      shell.style.setProperty('--text', t.text);
      shell.style.setProperty('--muted', t.muted);
      shell.style.setProperty('--accent', t.accent);
      shell.style.setProperty('--border', t.border);
      shell.style.setProperty('--font-family', fonts[state.fontFamily]);
      shell.style.setProperty('--font-size', `${state.fontSize}px`);
      shell.style.background = t.bg;
      shell.style.color = t.text;
      progress.style.background = t.accent;
      wrap.style.maxWidth = widths[state.columnWidth];
      fontBtn.textContent = state.fontFamily.toUpperCase();
      themeSwatches.forEach(({ key, el }) => el.classList.toggle('active', key === state.theme));
    }

    function persist() {
      chrome.storage.local.get('cleanmarkSettings').then(({ cleanmarkSettings = {} }) => {
        chrome.storage.local.set({
          cleanmarkSettings: { ...cleanmarkSettings, ...state }
        });
      });
    }

    shell.addEventListener('scroll', () => {
      const maxScroll = shell.scrollHeight - shell.clientHeight;
      const pct = maxScroll > 0 ? (shell.scrollTop / maxScroll) * 100 : 0;
      progress.style.width = `${Math.min(100, Math.max(0, pct))}%`;
    });

    const onKey = (e) => {
      if (e.key === 'Escape') {
        closeReader();
        window.removeEventListener('keydown', onKey);
      }
    };
    window.addEventListener('keydown', onKey);

    applyTheme();
    document.documentElement.style.overflow = 'hidden';
    document.documentElement.appendChild(host);
    return { open: true, stats: extracted.stats };
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    (async () => {
      const settings = msg.settings || {};
      if (msg.type === 'CLEANMARK_EXTRACT') {
        const res = extractPage(settings);
        sendResponse({
          ok: true,
          title: res.title,
          siteName: res.siteName,
          markdown: res.markdown,
          filename: res.filename,
          stats: res.stats
        });
        return;
      }
      if (msg.type === 'CLEANMARK_COPY_MD') {
        const res = extractPage(settings);
        await copyText(res.markdown);
        showToast(`Copied clean Markdown (${res.stats.words} words · ~${res.stats.estimatedTokens} tokens)`);
        sendResponse({ ok: true, stats: res.stats });
        return;
      }
      if (msg.type === 'CLEANMARK_TOGGLE_READER') {
        const status = toggleReader(settings);
        sendResponse({ ok: true, ...status });
        return;
      }
      sendResponse({ ok: false });
    })();
    return true;
  });
})();
