/**
 * PreToolUse hook for the implementation-planner agent of this plugin. It is registered
 * for the whole plugin (hooks/hooks.json), because Claude Code ignores `hooks` in the
 * frontmatter of plugin agents; callers other than the planner pass untouched.
 * - Write: allowed only for `<plansDir>/<name>.md` inside the project (default
 *   `docs/plans`, see settings.mjs), so the planner can never create or change
 *   specs, code or configs.
 * - Agent / Task: allowed only for the read-only `researcher` and `Explore`
 *   agents, so spec or code writing cannot be delegated either.
 * Reads the hook JSON from stdin. Exit 0 = allow (no output), exit 2 = block
 * (one-line reason on stderr, which Claude Code feeds back to the agent).
 */

import path from 'node:path';
import { readSettings } from './settings.mjs';

const PLANNER = 'sdd-engineering:implementation-planner';
const READ_ONLY_AGENTS = new Set(['research-tools:researcher', 'Explore']);

/**
 * Blocks the call: prints the reason and exits with code 2.
 * @param {string} reason One-line explanation shown to the agent.
 * @returns {never}
 */
function block(reason) {
  process.stderr.write(`planner-guard: blocked - ${reason}\n`);
  process.exit(2);
}

/**
 * Checks that a Write target is a Markdown file directly inside the plans folder.
 * @param {unknown} filePath The raw `tool_input.file_path`.
 * @param {string} projectDir Absolute project root.
 * @returns {string | null} Rejection reason, or null when allowed.
 */
function checkWrite(filePath, projectDir) {
  if (typeof filePath !== 'string' || filePath.length === 0) return 'missing file_path';
  const { plansDir: plans } = readSettings(projectDir);
  const plansDir = path.resolve(projectDir, plans);
  const rel = path.relative(plansDir, path.resolve(projectDir, filePath));
  const inside = rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
  if (!inside || rel.includes(path.sep) || rel.includes('/')) {
    return `writes are limited to ${plans}/<feature>.md, got ${filePath}`;
  }
  return path.extname(rel).toLowerCase() === '.md' ? null : 'plan file must be a .md file';
}

/**
 * Checks that a delegated subagent is one of the read-only agents.
 * @param {unknown} subagentType The raw `tool_input.subagent_type`.
 * @returns {string | null} Rejection reason, or null when allowed.
 */
function checkAgent(subagentType) {
  const type = typeof subagentType === 'string' && subagentType ? subagentType : 'general-purpose';
  return READ_ONLY_AGENTS.has(type)
    ? null
    : `only read-only agents (${[...READ_ONLY_AGENTS].join(', ')}) may be delegated to, got ${type}`;
}

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => (raw += chunk));
process.stdin.on('end', () => {
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    process.exit(0);
  }
  if (input?.agent_type !== PLANNER) process.exit(0);
  const projectDir = process.env.CLAUDE_PROJECT_DIR || input?.cwd || process.cwd();
  const tool = input?.tool_name;
  let reason = null;
  if (tool === 'Write') reason = checkWrite(input?.tool_input?.file_path, projectDir);
  else if (tool === 'Agent' || tool === 'Task') reason = checkAgent(input?.tool_input?.subagent_type);
  if (reason) block(reason);
  process.exit(0);
});
