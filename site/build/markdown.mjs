import { posix } from 'node:path';
import createDOMPurify from 'dompurify';
import { JSDOM } from 'jsdom';
import { Marked } from 'marked';

const purify = createDOMPurify(/** @type {any} */ (new JSDOM('').window));

/** Raw HTML is shown as text, so nothing in it can run. Comments carry no text, and `<br>` is harmless. */
const escapeHtml = (/** @type {string} */ text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const slug = (/** @type {string} */ text) =>
  text.toLowerCase().replace(/<[^>]*>/g, '').replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-');

/**
 * @typedef {object} RenderOptions
 * @property {string} file Path of the document in the repository.
 * @property {string} blobUrl Address of the repository files on GitHub, ending with a slash.
 * @property {string} idPrefix Prefix of heading ids, unique on the page.
 */

/**
 * Resolve a link of a document. Only http, https, in-page and repository links survive.
 * @param {string} href
 * @param {RenderOptions} options
 * @returns {string | null}
 */
export function resolveLink(href, { file, blobUrl, idPrefix }) {
  if (href.startsWith('#')) return `#${idPrefix}${slug(decodeURIComponentSafe(href.slice(1)))}`;
  if (/^https?:\/\//i.test(href)) return href;
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//') || /[\\\0]/.test(href)) return null;
  const [path, hash] = href.split('#');
  const target = posix.normalize(path.startsWith('/') ? path.slice(1) : posix.join(posix.dirname(file), path));
  if (target.startsWith('..')) return null;
  return blobUrl + target + (hash ? `#${hash}` : '');
}

function decodeURIComponentSafe(/** @type {string} */ text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/**
 * Render a Markdown document into sanitized HTML, one section per second-level heading.
 * @param {string} text Markdown without frontmatter.
 * @param {RenderOptions} options
 * @returns {{ title: string | null, html: string, length: number }[]}
 */
export function renderMarkdown(text, options) {
  const seen = new Map();
  const scroll = 'tabindex="0" role="region"';
  const marked = new Marked({
    gfm: true,
    renderer: {
      html({ text: raw }) {
        const kept = raw.replace(/<!--[\s\S]*?-->/g, '');
        return kept.split(/(<br\s*\/?>)/i).map((part, i) => (i % 2 ? '<br>' : escapeHtml(part))).join('');
      },
      heading({ tokens, depth, text: raw }) {
        const base = slug(raw);
        const count = seen.get(base) ?? 0;
        seen.set(base, count + 1);
        const id = options.idPrefix + base + (count ? `-${count}` : '');
        // The page already has its own h1 and h2, so headings of a document start at h3.
        const level = Math.min(depth + 2, 6);
        return `<h${level} id="${id}" class="doc-h${Math.min(depth, 3)}">${this.parser.parseInline(tokens)}</h${level}>\n`;
      },
      link({ href, tokens }) {
        const label = this.parser.parseInline(tokens);
        const target = resolveLink(href, options);
        return target ? `<a href="${escapeHtml(target)}">${label}</a>` : label;
      },
      image({ href, text: alt }) {
        // Pictures would be requests to other servers, so they become links.
        const target = resolveLink(href, options);
        const label = escapeHtml(alt || 'image');
        return target ? `<a href="${escapeHtml(target)}">${label}</a>` : label;
      },
      checkbox({ checked }) {
        // A task list is text here: there is nothing to tick on a page.
        return checked ? '☑ ' : '☐ ';
      },
      code({ text: code }) {
        return `<pre ${scroll} aria-label="Code"><code>${escapeHtml(code)}</code></pre>\n`;
      },
    },
  });

  const tokens = marked.lexer(text);
  /** @type {{ title: string | null, tokens: any[] }[]} */
  const groups = [{ title: null, tokens: [] }];
  for (const token of tokens) {
    if (token.type === 'heading' && token.depth === 2) groups.push({ title: plainText(token.text), tokens: [] });
    groups[groups.length - 1].tokens.push(token);
  }
  return groups
    .filter((group) => group.tokens.some((token) => token.type !== 'space'))
    .map((group) => {
      const raw = marked
        .parser(group.tokens)
        .replace(/<table>/g, `<div class="table-scroll" ${scroll} aria-label="Table"><table>`)
        .replace(/<\/table>/g, '</table></div>');
      const html = purify.sanitize(raw, {
        FORBID_TAGS: ['style', 'form', 'button', 'iframe', 'img', 'svg', 'math', 'video', 'audio', 'picture', 'input'],
        FORBID_ATTR: ['style'],
        // The rule below is applied to every attribute that is not listed here, not only to addresses.
        ADD_URI_SAFE_ATTR: ['tabindex', 'start', 'align'],
        ALLOWED_URI_REGEXP: /^(?:https?:\/\/|#)/i,
      });
      return { title: group.title, html, length: group.tokens.reduce((sum, token) => sum + token.raw.length, 0) };
    });
}

/** Inline Markdown without its markup. */
export function plainText(/** @type {string} */ text) {
  return text
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*]+/g, '')
    .trim();
}

/**
 * The text of a document that search looks in: no frontmatter, code blocks, comments or markup.
 * @param {string} text Markdown without frontmatter.
 * @returns {string}
 */
export function searchText(text) {
  return text
    .replace(/^[ \t]*(```+|~~~+)[\s\S]*?^[ \t]*\1[ \t]*$/gm, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^[ \t]*\|?[ \t:|-]*-{3,}[ \t:|-]*$/gm, ' ')
    .replace(/^[ \t]*(?:#{1,6}|>|[-*+])[ \t]+/gm, '')
    .replace(/[`*|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/ ([.,;:!?)])/g, '$1')
    .trim();
}
