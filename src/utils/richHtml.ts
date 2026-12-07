// Safe rich-HTML sanitization, legacy markdown conversion, and plain-text helpers
// for the WordPress-style Blog Editor and Blog Reader (zero dangerouslySetInnerHTML).

const ALLOWED_TAGS = new Set([
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'del',
  'ul',
  'ol',
  'li',
  'blockquote',
  'a',
  'hr',
  'br',
  'img',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'code',
  'pre',
  'div',
  'span',
]);

const VOID_TAGS = new Set(['br', 'hr', 'img']);
const ALIGN_ALLOWED = new Set(['left', 'center', 'right', 'justify']);

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function looksLikeHtml(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  return /<\/?(p|h[1-6]|ul|ol|li|blockquote|div|strong|b|em|i|u|a|hr|br|img|table|pre|code)(\s|>|\/)/i.test(
    trimmed
  );
}

export function sanitizeLinkUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed, 'https://pjsventure.local');
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    ) {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeImageUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

export function legacyMarkdownToHtml(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '<p></p>';
  if (looksLikeHtml(trimmed)) {
    return sanitizeRichHtml(trimmed);
  }

  const blocks = trimmed
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const htmlBlocks = blocks.map((block) => {
    if (block.startsWith('### ')) {
      return `<h3>${escapeHtml(block.replace(/^###\s+/, ''))}</h3>`;
    }
    if (block.startsWith('## ')) {
      return `<h2>${escapeHtml(block.replace(/^##\s+/, ''))}</h2>`;
    }
    if (block.startsWith('# ')) {
      return `<h1>${escapeHtml(block.replace(/^#\s+/, ''))}</h1>`;
    }
    if (block.startsWith('> ')) {
      return `<blockquote><p>${escapeHtml(block.replace(/^>\s+/, ''))}</p></blockquote>`;
    }
    const lines = block.split('\n');
    if (lines.every((l) => l.trim().startsWith('- '))) {
      const items = lines
        .map((l) => `<li>${escapeHtml(l.trim().replace(/^-\s+/, ''))}</li>`)
        .join('');
      return `<ul>${items}</ul>`;
    }
    return `<p>${lines.map((l) => escapeHtml(l)).join('<br>')}</p>`;
  });

  return htmlBlocks.join('\n');
}

function serializeSafeNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return escapeHtml(node.textContent || '');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }

  const el = node as HTMLElement;
  let tag = el.tagName.toLowerCase();

  // Strip dangerous embedded containers completely
  if (
    tag === 'script' ||
    tag === 'style' ||
    tag === 'iframe' ||
    tag === 'object' ||
    tag === 'embed' ||
    tag === 'svg' ||
    tag === 'form' ||
    tag === 'noscript'
  ) {
    return '';
  }

  if (tag === 'h5' || tag === 'h6') tag = 'h4';
  if (tag === 'b') tag = 'strong';
  if (tag === 'i') tag = 'em';

  const childrenHtml = Array.from(el.childNodes).map(serializeSafeNode).join('');

  if (!ALLOWED_TAGS.has(tag)) {
    return childrenHtml;
  }

  if (tag === 'br') return '<br>';
  if (tag === 'hr') return '<hr>';

  if (tag === 'img') {
    const safeSrc = sanitizeImageUrl(el.getAttribute('src') || '');
    if (!safeSrc) return '';
    const alt = escapeHtml((el.getAttribute('alt') || 'Article image').slice(0, 160));
    return `<img src="${escapeHtml(safeSrc)}" alt="${alt}">`;
  }

  if (tag === 'a') {
    const safeHref = sanitizeLinkUrl(el.getAttribute('href') || '');
    if (!safeHref) return childrenHtml;
    return `<a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer">${childrenHtml || escapeHtml(safeHref)}</a>`;
  }

  let attrs = '';
  const align = el.style?.textAlign?.toLowerCase() || '';
  if (
    ALIGN_ALLOWED.has(align) &&
    (tag === 'p' ||
      tag === 'h1' ||
      tag === 'h2' ||
      tag === 'h3' ||
      tag === 'h4' ||
      tag === 'blockquote' ||
      tag === 'div' ||
      tag === 'li')
  ) {
    attrs += ` style="text-align: ${align}"`;
  }

  if (VOID_TAGS.has(tag)) {
    return `<${tag}${attrs}>`;
  }

  return `<${tag}${attrs}>${childrenHtml}</${tag}>`;
}

export function sanitizeRichHtml(rawHtml: string): string {
  const trimmed = rawHtml.trim();
  if (!trimmed) return '';
  if (typeof DOMParser === 'undefined') {
    return trimmed
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
      .replace(/\son\w+="[^"]*"/gi, '')
      .replace(/\son\w+='[^']*'/gi, '');
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(trimmed, 'text/html');
  const serialized = Array.from(doc.body.childNodes).map(serializeSafeNode).join('');
  return serialized.trim();
}

export function htmlToPlainText(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (looksLikeHtml(trimmed) && typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(trimmed, 'text/html');
    return (doc.body.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return trimmed
    .replace(/<[^>]+>/g, ' ')
    .replace(/^#{1,4}\s+/gm, '')
    .replace(/^>\s+/gm, '')
    .replace(/^-\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function countWordsFromContent(input: string): number {
  const plain = htmlToPlainText(input);
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}
