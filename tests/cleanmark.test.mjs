import test from 'node:test';
import assert from 'node:assert/strict';
import {
  nodeToMarkdown,
  normalizeMarkdown,
  formatDocumentMarkdown,
  estimateReadingStats,
  makeSafeFilename,
  isNoiseElement,
  resolveUrl
} from '../shared/markdown.js';

function el(tagName, attrs = {}, children = []) {
  const node = {
    nodeType: 1,
    tagName: tagName.toUpperCase(),
    id: attrs.id || '',
    className: attrs.class || '',
    attributes: attrs,
    childNodes: children.map((c) =>
      typeof c === 'string' ? { nodeType: 3, nodeValue: c, textContent: c } : c
    ),
    getAttribute(name) {
      return Object.prototype.hasOwnProperty.call(attrs, name) ? attrs[name] : null;
    },
    hasAttribute(name) {
      return Object.prototype.hasOwnProperty.call(attrs, name);
    },
    get textContent() {
      return this.childNodes.map((c) => c.textContent || c.nodeValue || '').join('');
    }
  };
  return node;
}

test('strips boilerplate noise elements while keeping article content', () => {
  const article = el('article', {}, [
    el('nav', {}, ['Home | Pricing | Login']),
    el('div', { class: 'cookie-banner' }, ['Accept all cookies']),
    el('h1', {}, ['Clean Architecture']),
    el('p', {}, [
      'Read the ',
      el('a', { href: '/docs/start' }, ['getting started guide']),
      ' with ',
      el('strong', {}, ['bold']),
      ' and ',
      el('code', {}, ['inline()']),
      '.'
    ]),
    el('aside', { class: 'newsletter-signup' }, ['Subscribe now!'])
  ]);

  const md = normalizeMarkdown(nodeToMarkdown(article, { baseUrl: 'https://digirevlabs.com/blog/post' }));
  assert.match(md, /^# Clean Architecture/m);
  assert.match(md, /\[getting started guide\]\(https:\/\/digirevlabs\.com\/docs\/start\)/);
  assert.match(md, /\*\*bold\*\* and `inline\(\)`/);
  assert.doesNotMatch(md, /Accept all cookies/);
  assert.doesNotMatch(md, /Subscribe now/);
  assert.doesNotMatch(md, /Pricing/);
});

test('converts fenced code blocks with language hints, nested lists, blockquotes, and GFM tables', () => {
  const doc = el('main', {}, [
    el('pre', {}, [
      el('code', { class: 'language-typescript' }, ['const x: number = 42;\nconsole.log(x);'])
    ]),
    el('blockquote', {}, [el('p', {}, ['Simplicity is prerequisite for reliability.'])]),
    el('ul', {}, [
      el('li', {}, [
        'Parent item',
        el('ul', {}, [el('li', {}, ['Child item'])])
      ])
    ]),
    el('table', {}, [
      el('thead', {}, [
        el('tr', {}, [el('th', {}, ['App']), el('th', {}, ['Price'])])
      ]),
      el('tbody', {}, [
        el('tr', {}, [el('td', {}, ['CleanMark']), el('td', {}, ['$0'])])
      ])
    ])
  ]);

  const md = normalizeMarkdown(nodeToMarkdown(doc, { baseUrl: 'https://example.com' }));
  assert.match(md, /```typescript\nconst x: number = 42;\nconsole\.log\(x\);\n```/);
  assert.match(md, /> Simplicity is prerequisite for reliability\./);
  assert.match(md, /- Parent item\n  - Child item/);
  assert.match(md, /\| App \| Price \|\n\| --- \| --- \|\n\| CleanMark \| \$0 \|/);
});

test('formats YAML frontmatter, token stats, safe filenames, and skips javascript URLs', () => {
  const full = formatDocumentMarkdown({
    title: 'Hello "CleanMark" World',
    url: 'https://digirevlabs.com/stories/test',
    author: 'DigiRevLabs',
    siteName: 'DigiRevLabs',
    bodyMarkdown: 'This is a clean body paragraph with several words for token counting.',
    includeFrontmatter: true
  });

  assert.match(full, /^---\ntitle: "Hello \\"CleanMark\\" World"/);
  assert.match(full, /source: "https:\/\/digirevlabs\.com\/stories\/test"/);
  assert.match(full, /# Hello "CleanMark" World/);

  const stats = estimateReadingStats(full);
  assert.ok(stats.words >= 15);
  assert.ok(stats.estimatedTokens >= 10);
  assert.equal(stats.readingMinutes, 1);

  assert.equal(makeSafeFilename('How to Build CleanMark (2026)!'), 'how-to-build-cleanmark-2026.md');
  assert.equal(resolveUrl('javascript:alert(1)', 'https://example.com'), '');
  assert.equal(isNoiseElement(el('div', { class: 'related-posts' }, ['More'])), true);
});
