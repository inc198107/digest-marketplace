import YAML from 'yaml';

const BLOCK = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
const PLAIN_LINE = /^([A-Za-z][\w-]*):[ \t]+(?!["'[{|>&*!#])(\S.*)$/;

/**
 * Split a Markdown file into its frontmatter and body.
 *
 * Claude Code accepts descriptions that are not strict YAML, such as an unquoted text with ": " in it.
 * When the strict parse fails, one-line plain values are quoted and the block is parsed again.
 * @param {string} text File content.
 * @returns {{ data: Record<string, any>, body: string }}
 * @throws When the frontmatter cannot be read either way.
 */
export function readFrontmatter(text) {
  const match = BLOCK.exec(text);
  if (!match) return { data: {}, body: text };
  const body = text.slice(match[0].length);
  let data;
  try {
    data = YAML.parse(match[1]);
  } catch (strict) {
    const quoted = match[1]
      .split(/\r?\n/)
      .map((line) => line.replace(PLAIN_LINE, (_, key, value) => `${key}: ${JSON.stringify(value.trimEnd())}`))
      .join('\n');
    try {
      data = YAML.parse(quoted);
    } catch {
      throw strict;
    }
  }
  if (data === null || data === undefined) return { data: {}, body };
  if (typeof data !== 'object' || Array.isArray(data)) throw new Error('the frontmatter is not a list of fields');
  return { data, body };
}

/**
 * Read a field that is either a YAML list or a comma-separated string.
 * @param {unknown} value
 * @returns {string[]}
 */
export function toList(value) {
  if (value === undefined || value === null) return [];
  const items = Array.isArray(value) ? value : splitOutsideParentheses(String(value));
  return items.map((item) => String(item).trim()).filter(Boolean);
}

/** `Bash(git add:*, git status), Read` is two tools, not three. */
function splitOutsideParentheses(/** @type {string} */ text) {
  return text.split(/,(?![^(]*\))/);
}
