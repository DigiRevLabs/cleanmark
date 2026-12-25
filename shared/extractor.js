import {
  formatDocumentMarkdown,
  isNoiseElement,
  nodeToMarkdown,
  estimateReadingStats,
  makeSafeFilename
} from './markdown.js';

export function pickArticleRoot(doc) {
  const prioritySelectors = [
    'article',
    'main article',
    '[role="main"] article',
    'main',
    '[role="main"]',
    '.post-content',
    '.article-content',
    '.entry-content',
    '.markdown-body',
    '#content'
  ];

  let bestNode = null;
  let bestScore = 0;

  for (const selector of prioritySelectors) {
    const matches = doc.querySelectorAll(selector);
    for (const el of matches) {
      if (isNoiseElement(el)) continue;
      const textLen = (el.textContent || '').trim().length;
      const pCount = el.querySelectorAll('p, pre, li, h2, h3').length;
      const linkTextLen = Array.from(el.querySelectorAll('a')).reduce(
        (sum, a) => sum + (a.textContent || '').trim().length,
        0
      );
      const linkDensity = textLen > 0 ? linkTextLen / textLen : 1;
      const score = textLen * (1 - Math.min(0.85, linkDensity)) + pCount * 80;
      if (score > bestScore && textLen >= 180) {
        bestScore = score;
        bestNode = el;
      }
    }
    if (bestNode && bestScore > 900) break;
  }

  if (bestNode) return bestNode;

  // Fallback: score all block containers by paragraph text density
  const candidates = doc.querySelectorAll('section, div');
  for (const el of candidates) {
    if (isNoiseElement(el)) continue;
    const paragraphs = el.querySelectorAll(':scope > p, :scope > pre, :scope > blockquote');
    if (paragraphs.length < 2) continue;
    let pText = 0;
    for (const p of paragraphs) pText += (p.textContent || '').trim().length;
    if (pText > bestScore) {
      bestScore = pText;
      bestNode = el;
    }
  }

  return bestNode || doc.body;
}

export function extractArticle(doc, options = {}) {
  const getMeta = (names) => {
    for (const name of names) {
      const el =
        doc.querySelector(`meta[property="${name}"]`) ||
        doc.querySelector(`meta[name="${name}"]`);
      const val = el?.getAttribute('content')?.trim();
      if (val) return val;
    }
    return '';
  };

  const h1Text = doc.querySelector('article h1, main h1, h1')?.textContent?.trim() || '';
  const title = h1Text || getMeta(['og:title', 'twitter:title']) || doc.title || 'Untitled Page';
  const author = getMeta(['author', 'article:author', 'twitter:creator']);
  const siteName = getMeta(['og:site_name']) || (doc.location?.hostname?.replace(/^www\./, '') ?? '');
  const publishedAt =
    getMeta(['article:published_time', 'datePublished', 'pubdate']) ||
    doc.querySelector('time[datetime]')?.getAttribute('datetime') ||
    '';
  const url = doc.location?.href || options.baseUrl || '';

  const root = pickArticleRoot(doc);
  const bodyMarkdown = nodeToMarkdown(root, {
    baseUrl: url,
    includeLinks: options.includeLinks ?? true,
    includeImages: options.includeImages ?? true
  });

  const markdown = formatDocumentMarkdown({
    title,
    url,
    author,
    siteName,
    publishedAt,
    bodyMarkdown,
    includeFrontmatter: options.includeFrontmatter ?? false
  });

  const stats = estimateReadingStats(markdown);

  return {
    title,
    author,
    siteName,
    publishedAt,
    url,
    markdown,
    bodyMarkdown,
    filename: makeSafeFilename(title),
    stats
  };
}
