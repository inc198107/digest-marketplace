/** Nothing is loaded from other servers, and no inline script or style can run. */
const CONTENT_POLICY = [
  "default-src 'none'", "script-src 'self'", "style-src 'self'", "font-src 'self'", "img-src 'self'",
  "connect-src 'self'", "form-action 'self'", "base-uri 'none'",
].join('; ');

const escape = (/** @type {string} */ text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The HTML file around a rendered page.
 * @param {{ title: string, description: string, html: string }} page
 * @param {{ base: string, scripts?: string[], styles?: string[], preload?: string[], policy?: boolean }} assets Addresses as they are served.
 */
export function htmlDocument(page, { base, scripts = [], styles = [], preload = [], policy = true }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
${policy ? `<meta http-equiv="Content-Security-Policy" content="${CONTENT_POLICY}">\n` : ''}<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(page.title)}</title>
<meta name="description" content="${escape(page.description)}">
<meta name="referrer" content="no-referrer">
<link rel="icon" href="${base}icon.svg" type="image/svg+xml">
${styles.map((href) => `<link rel="stylesheet" href="${href}">`).join('\n')}
${preload.map((href) => `<link rel="modulepreload" href="${href}">`).join('\n')}
${scripts.map((src) => `<script type="module" src="${src}"></script>`).join('\n')}
</head>
<body>
<div id="root">${page.html}</div>
</body>
</html>
`;
}
