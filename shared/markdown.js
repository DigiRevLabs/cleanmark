/**
 * CleanMark Core Markdown & Boilerplate Conversion Engine (Pure ES Module)
 * Works identically in browser DOM and Node.js unit tests.
 */

export const NOISE_TAGS = new Set([
  'SCRIPT', 'STYLE', 'NOSCRIPT', 'IFRAME', 'SVG', 'CANVAS',
  'NAV', 'ASIDE', 'FOOTER', 'FORM', 'BUTTON', 'INPUT', 'SELECT',
  'TEXTAREA', 'DIALOG', 'TEMPLATE', 'AUDIO', 'VIDEO', 'OBJECT', 'EMBED'
]);

const NOISE_PATTERN = /(cookie|consent|gdpr|banner|newsletter|subscribe|signup|sign-up|popup|modal|advert|ad-slot|adsbox|sponsor|promo|social-share|share-bar|share-buttons|related-posts|recommended|comments|comment-section|disqus|sidebar|rail|breadcrumb|pagination|toc-drawer|sticky-bar|floating-bar|paywall)/i;

export function isNoiseElement(el) {
  if (!el || el.nodeType !== 1) return false;
  const tag = (el.tagName || '').toUpperCase();
  if (NOISE_TAGS.has(tag)) return true;

  const role = (el.getAttribute?.('role') || '').toLowerCase();
  if (['navigation', 'banner', 'contentinfo', 'complementary', 'search', 'dialog', 'alertdialog'].includes(role)) {
    return true;
  }

  if (el.getAttribute?.('aria-hidden') === 'true') return true;
  if (el.hasAttribute?.('hidden')) return true;

  const idAndClass = `${el.id || ''} ${typeof el.className === 'string' ? el.className : ''}`;
  if (idAndClass.trim() && NOISE_PATTERN.test(idAndClass)) {
    // Don't strip the main article container if it happens to match a broad word
    if (tag === 'ARTICLE' || tag === 'MAIN' || tag === 'BODY') return false;
    return true;
  }

  return false;
}

export function resolveUrl(rawUrl, baseUrl) {
  if (!rawUrl) return '';
  const trimmed = String(rawUrl).trim();
  if (!trimmed || trimmed.startsWith('javascript:') || trimmed.startsWith('data:') || trimmed.startsWith('#')) {
    return '';
  }
  try {
    return baseUrl ? new URL(trimmed, baseUrl).href : trimmed;
  } catch {
    return trimmed;
  }
}

export function detectCodeLanguage(node) {
  if (!node) return '';
  const candidates = [
    typeof node.className === 'string' ? node.className : '',
    node.getAttribute?.('data-language') || '',
    node.getAttribute?.('data-lang') || ''
  ].join(' ');
  const match = candidates.match(/(?:language-|lang-|highlight-)([a-z0-9+#._-]+)/i);
  if (match) return match[1].toLowerCase();
  return '';
}

function collapseInlineWhitespace(text) {
  return String(text || '').replace(/\s+/g, ' ');
}

function escapeMarkdownText(text) {
  return String(text || '').replace(/([\\`*_{}[\]])/g, '\\$1');
}

function convertTableNode(tableNode, options) {
  const rows = [];
  const collectRows = (n) => {
    if (!n || !n.childNodes) return;
    for (const child of n.childNodes) {
      if (child.nodeType !== 1) continue;
      const t = child.tagName.toUpperCase();
      if (t === 'TR') {
        const cells = [];
        for (const cell of child.childNodes) {
          if (cell.nodeType === 1 && (cell.tagName.toUpperCase() === 'TD' || cell.tagName.toUpperCase() === 'TH')) {
            const raw = serializeChildren(cell, options, { inInline: true }).trim().replace(/\n+/g, ' ').replace(/\|/g, '\\|');
            cells.push(raw || ' ');
          }
        }
        if (cells.length > 0) rows.push(cells);
      } else if (t === 'THEAD' || t === 'TBODY' || t === 'TFOOT') {
        collectRows(child);
      }
    }
  };
  collectRows(tableNode);
  if (rows.length === 0) return '';

  const colCount = Math.max(...rows.map((r) => r.length));
  const padRow = (r) => {
    const padded = [...r];
    while (padded.length < colCount) padded.push(' ');
    return `| ${padded.join(' | ')} |`;
  };

  const header = padRow(rows[0]);
  const separator = `| ${Array(colCount).fill('---').join(' | ')} |`;
  const body = rows.slice(1).map(padRow);
  return `\n\n${[header, separator, ...body].join('\n')}\n\n`;
}

function serializeList(listNode, options, depth) {
  const ordered = listNode.tagName.toUpperCase() === 'OL';
  let index = Number(listNode.getAttribute?.('start')) || 1;
  const lines = [];
  const indent = '  '.repeat(depth);

  for (const child of listNode.childNodes || []) {
    if (child.nodeType !== 1 || child.tagName.toUpperCase() !== 'LI') continue;
    const bullet = ordered ? `${index++}. ` : '- ';
    let itemText = '';
    const nestedBlocks = [];

    for (const liChild of child.childNodes || []) {
      if (liChild.nodeType === 1 && (liChild.tagName.toUpperCase() === 'UL' || liChild.tagName.toUpperCase() === 'OL')) {
        nestedBlocks.push(serializeList(liChild, options, depth + 1));
      } else {
        itemText += nodeToMarkdown(liChild, options, { inInline: true, listDepth: depth });
      }
    }

    const cleaned = itemText.replace(/\s*\n+\s*/g, ' ').trim();
    if (cleaned) {
      lines.push(`${indent}${bullet}${cleaned}`);
    }
    for (const nested of nestedBlocks) {
      const tight = nested.replace(/^\n+|\n+$/g, '');
      if (tight) lines.push(tight);
    }
  }

  return lines.length > 0 ? `\n${lines.join('\n')}\n` : '';
}

function serializeChildren(node, options, ctx = {}) {
  let out = '';
  for (const child of node.childNodes || []) {
    out += nodeToMarkdown(child, options, ctx);
  }
  return out;
}

export function nodeToMarkdown(node, options = {}, ctx = {}) {
  const opts = {
    baseUrl: '',
    includeLinks: true,
    includeImages: true,
    ...options
  };

  if (!node) return '';

  // Text node
  if (node.nodeType === 3) {
    const raw = node.nodeValue ?? node.textContent ?? '';
    if (ctx.inPre) return raw;
    const collapsed = collapseInlineWhitespace(raw);
    return collapsed;
  }

  if (node.nodeType !== 1) return '';
  if (isNoiseElement(node)) return '';

  const tag = node.tagName.toUpperCase();

  switch (tag) {
    case 'H1':
    case 'H2':
    case 'H3':
    case 'H4':
    case 'H5':
    case 'H6': {
      const level = Number(tag.slice(1));
      const text = serializeChildren(node, opts, { inInline: true }).trim();
      if (!text) return '';
      return `\n\n${'#'.repeat(level)} ${text}\n\n`;
    }

    case 'P': {
      const text = serializeChildren(node, opts, { inInline: true }).trim();
      return text ? `\n\n${text}\n\n` : '';
    }

    case 'BR':
      return ctx.inInline ? '  \n' : '\n';

    case 'HR':
      return '\n\n---\n\n';

    case 'STRONG':
    case 'B': {
      const text = serializeChildren(node, opts, { inInline: true }).trim();
      return text ? `**${text}**` : '';
    }

    case 'EM':
    case 'I': {
      const text = serializeChildren(node, opts, { inInline: true }).trim();
      return text ? `*${text}*` : '';
    }

    case 'DEL':
    case 'S': {
      const text = serializeChildren(node, opts, { inInline: true }).trim();
      return text ? `~~${text}~~` : '';
    }

    case 'CODE': {
      if (ctx.inPre) return node.textContent || '';
      const raw = (node.textContent || '').trim();
      if (!raw) return '';
      const fence = raw.includes('`') ? '``' : '`';
      return `${fence}${raw}${fence}`;
    }

    case 'PRE': {
      const codeChild = Array.from(node.childNodes || []).find(
        (c) => c.nodeType === 1 && c.tagName.toUpperCase() === 'CODE'
      );
      const lang = detectCodeLanguage(codeChild) || detectCodeLanguage(node);
      const rawCode = (codeChild ? codeChild.textContent : node.textContent) || '';
      const trimmedCode = rawCode.replace(/^\n+|\n+$/g, '');
      if (!trimmedCode) return '';
      const fence = trimmedCode.includes('```') ? '~~~~' : '```';
      return `\n\n${fence}${lang}\n${trimmedCode}\n${fence}\n\n`;
    }

    case 'BLOCKQUOTE': {
      const inner = serializeChildren(node, opts, {}).trim();
      if (!inner) return '';
      const quoted = inner
        .split('\n')
        .map((line) => (line.trim() ? `> ${line}` : '>'))
        .join('\n');
      return `\n\n${quoted}\n\n`;
    }

    case 'A': {
      const text = serializeChildren(node, opts, { inInline: true }).trim();
      if (!text) return '';
      if (!opts.includeLinks) return text;
      const href = resolveUrl(node.getAttribute?.('href'), opts.baseUrl);
      if (!href) return text;
      return `[${text}](${href})`;
    }

    case 'IMG': {
      if (!opts.includeImages) return '';
      const src = resolveUrl(node.getAttribute?.('src') || node.getAttribute?.('data-src'), opts.baseUrl);
      if (!src) return '';
      const alt = (node.getAttribute?.('alt') || '').trim().replace(/[\[\]]/g, '');
      return `\n\n![${alt}](${src})\n\n`;
    }

    case 'UL':
    case 'OL':
      return `\n${serializeList(node, opts, ctx.listDepth || 0)}\n`;

    case 'TABLE':
      return convertTableNode(node, opts);

    case 'FIGURE': {
      const content = serializeChildren(node, opts, {}).trim();
      return content ? `\n\n${content}\n\n` : '';
    }

    case 'FIGCAPTION': {
      const cap = serializeChildren(node, opts, { inInline: true }).trim();
      return cap ? `\n*${cap}*\n` : '';
    }

    default:
      return serializeChildren(node, opts, ctx);
  }
}

export function normalizeMarkdown(md) {
  return String(md || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function estimateReadingStats(markdown) {
  const plain = String(markdown || '')
    .replace(/```[\s\S]*?```/g, (m) => m.replace(/```[a-z0-9_-]*/gi, ''))
    .replace(/[#>*_`[\]()]/g, ' ');
  const words = plain.split(/\s+/).filter(Boolean).length;
  const chars = String(markdown || '').length;
  const estimatedTokens = Math.max(1, Math.ceil(chars / 4));
  const readingMinutes = Math.max(1, Math.ceil(words / 220));
  return { words, chars, estimatedTokens, readingMinutes };
}

export function formatDocumentMarkdown({ title, url, author, siteName, publishedAt, bodyMarkdown, includeFrontmatter = false }) {
  const cleanBody = normalizeMarkdown(bodyMarkdown);
  const safeTitle = String(title || 'Untitled Page').trim();
  const parts = [];

  if (includeFrontmatter) {
    const fmLines = ['---', `title: "${safeTitle.replace(/"/g, '\\"')}"`];
    if (url) fmLines.push(`source: "${url}"`);
    if (author) fmLines.push(`author: "${String(author).replace(/"/g, '\\"')}"`);
    if (siteName) fmLines.push(`site: "${String(siteName).replace(/"/g, '\\"')}"`);
    if (publishedAt) fmLines.push(`published: "${publishedAt}"`);
    fmLines.push(`clipped_at: "${new Date().toISOString()}"`);
    fmLines.push('---');
    parts.push(fmLines.join('\n'));
  }

  const startsWithH1 = /^#\s+/m.test(cleanBody.split('\n')[0] || '');
  if (!startsWithH1 && safeTitle) {
    parts.push(`# ${safeTitle}`);
  }

  if (!includeFrontmatter && url) {
    const metaBits = [];
    if (author) metaBits.push(`By ${author}`);
    if (siteName) metaBits.push(siteName);
    metaBits.push(`[Source](${url})`);
    parts.push(`> ${metaBits.join(' • ')}`);
  }

  if (cleanBody) {
    parts.push(cleanBody);
  }

  return normalizeMarkdown(parts.join('\n\n'));
}

export function makeSafeFilename(title) {
  const slug = String(title || 'cleanmark-article')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return `${slug || 'cleanmark-article'}.md`;
}
