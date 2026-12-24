/**
 * PreToolUse hook that keeps two agents of this plugin read-only in Bash.
 * Claude Code ignores `hooks` in the frontmatter of plugin agents, so the hook is
 * registered for the whole plugin (hooks/hooks.json) and picks its agents by the
 * `agent_type` of the hook input. Every other caller passes untouched.
 * For a guarded agent a command is allowed only when every segment of it matches
 * the allowlist below. Exit 0 = allow (no output), exit 2 = block (one-line reason
 * on stderr, which Claude Code feeds back). Anything not recognised is rejected.
 * For `planOnly` agents package-manager runs (tests, typecheck) are rejected too:
 * a planner reads code, it never executes it. The verifier may run the test commands
 * listed below and the `checks` of the project settings (settings.mjs). The guard only
 * blocks: an allowed command still goes through the user's permission rules.
 */

import { readSettings } from './settings.mjs';

/** Guarded agents by their scoped name. */
const GUARDED = new Map([
  ['sdd-engineering:implementation-planner', { planOnly: true }],
  ['sdd-engineering:plan-verifier', { planOnly: false }],
]);
let planOnly = true;
/** Declared checks of the project, split into single commands. */
let declared = new Set();

const GIT_READ = new Set([
  'diff', 'log', 'show', 'status', 'rev-parse', 'ls-files', 'merge-base', 'grep',
]);
const PLAIN_READ = new Set(['ls', 'cat', 'head', 'tail', 'wc', 'grep', 'rg']);
const FIND_FORBIDDEN = new Set(['-delete', '-exec', '-execdir', '-ok', '-okdir', '-fprint', '-fprint0', '-fprintf', '-fls']);
const PKG_MANAGERS = new Set(['npm', 'pnpm', 'yarn', 'bun']);
const PKG_TASKS = [
  ['test'],
  ['run', 'test'],
  ['typecheck'],
  ['run', 'typecheck'],
  ['exec', 'vitest', 'run'],
  ['exec', 'tsc', '--noEmit'],
];
/** Test commands of other stacks, by program. */
const RUNNER_TASKS = new Map([
  ['node', [['--test']]],
  ['npx', [['vitest', 'run'], ['tsc', '--noEmit']]],
  ['pytest', [[]]],
  ['python', [['-m', 'pytest'], ['-m', 'unittest']]],
  ['python3', [['-m', 'pytest'], ['-m', 'unittest']]],
  ['py', [['-m', 'pytest'], ['-m', 'unittest']]],
  ['go', [['test'], ['vet']]],
  ['cargo', [['test'], ['check']]],
  ['dotnet', [['test']]],
  ['make', [['test'], ['check']]],
]);
/** Options a runner may get besides paths: none of them writes a file or runs another program. */
const RUNNER_FLAGS = new Set(['-q', '-v', '-x', '-vv', '--quiet', '--verbose', '-short', '-race', '--workspace', '--all', '--locked', '--no-build']);

/**
 * Blocks the call: prints the reason and exits with code 2.
 * @param {string} reason One-line explanation shown to the agent.
 * @returns {never}
 */
function block(reason) {
  process.stderr.write(`read-only-bash: blocked - ${reason}\n`);
  process.exit(2);
}

/**
 * Removes one pair of surrounding quotes from a token.
 * @param {string} token Raw whitespace-separated token.
 * @returns {string} The token without wrapping quotes.
 */
function unquote(token) {
  return token.replace(/^(['"])(.*)\1$/, '$2');
}

/**
 * Checks `curl` arguments: GET only, no body, upload or file output.
 * @param {string[]} args Tokens after `curl`.
 * @returns {string | null} Rejection reason, or null when allowed.
 */
function checkCurl(args) {
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-X' || a === '--request') {
      if ((args[i + 1] ?? '').toUpperCase() !== 'GET') return 'curl allows GET only';
      i++;
    } else if (/^--(data|form|upload-file|output|remote-name|json|request)/.test(a)) {
      return 'curl body, upload or file output is not allowed';
    } else if (/^-[A-Za-z]+$/.test(a) && /[XdFTKoO]/.test(a)) {
      return 'curl body, upload or file output is not allowed';
    }
  }
  return null;
}

/**
 * Checks a test command of a non-npm stack: a known task, then only paths and harmless options.
 * @param {string} cmd Program.
 * @param {string[]} args Its arguments.
 * @returns {string | null} Rejection reason, or null when allowed.
 */
function checkRunner(cmd, args) {
  const task = (RUNNER_TASKS.get(cmd) ?? []).find((words) => words.every((w, i) => args[i] === w));
  if (!task) return `${cmd} ${args.join(' ')} is not an allowed check`;
  const bad = args.slice(task.length).find((a) => !RUNNER_FLAGS.has(a) && !/^[\w./*:@[\]][\w./*:@[\]-]*$/.test(a));
  return bad ? `${cmd} option ${bad} is not on the read-only list` : null;
}

/**
 * Checks one command segment (no `&&`, `||`, `;`, `|`, `&`) against the allowlist.
 * @param {string} segment A single simple command.
 * @returns {string | null} Rejection reason, or null when allowed.
 */
function checkSegment(segment) {
  const t = segment.trim().split(/\s+/).filter(Boolean).map(unquote);
  if (t.length === 0) return null;
  if (!planOnly && declared.has(segment.trim().replace(/\s+/g, ' '))) return null;
  const [cmd, ...args] = t;
  if (PKG_MANAGERS.has(cmd) || RUNNER_TASKS.has(cmd)) {
    if (planOnly) return `${cmd} runs are not allowed in plan-only mode; implementers run the checks`;
    if (args.some((a) => /^(--outputFile|-u$|--update)/.test(a))) return 'test run must not write files';
    if (RUNNER_TASKS.has(cmd)) return checkRunner(cmd, args);
    const ok = PKG_TASKS.some((task) => task.every((w, i) => args[i] === w));
    return ok ? null : `${cmd} ${args.join(' ')} is not an allowed check`;
  }
  switch (cmd) {
    case 'cd':
      return null;
    case 'git': {
      const sub = args[0];
      if (args.some((a) => a.startsWith('--output'))) return 'git --output writes files';
      if (sub === 'branch') {
        return args.length === 2 && args[1] === '--show-current' ? null : 'only git branch --show-current';
      }
      if (sub === 'grep' && args.some((a) => /^(-O|--open-files-in-pager)/.test(a))) return 'git grep -O runs a pager command';
      return sub && GIT_READ.has(sub) ? null : `git ${sub ?? ''} is not on the read-only list`;
    }
    case 'find':
      return args.some((a) => FIND_FORBIDDEN.has(a)) ? 'find with write/exec action' : null;
    case 'rg':
      return args.some((a) => a.startsWith('--pre')) ? 'rg --pre runs commands' : null;
    case 'onion-check':
      return args.every((a) => a === '--all') ? null : 'onion-check allows only --all here';
    case 'curl':
      return checkCurl(args);
    default:
      return PLAIN_READ.has(cmd) ? null : `${cmd} is not on the read-only list`;
  }
}

/**
 * Splits a command line into single commands.
 * @param {string} command Full command line.
 * @returns {string[]} Its segments.
 */
function split(command) {
  return command.replace(/2>&1/g, '').split(/&&|\|\||[;|&\n]/);
}

/**
 * Validates a full Bash command line.
 * @param {string} command The raw `tool_input.command`.
 * @returns {string | null} Rejection reason, or null when allowed.
 */
function checkCommand(command) {
  if (/\$\(|`|<\(|>\(/.test(command)) return 'command substitution is not allowed';
  if (/(^|[^\\])>/.test(command.replace(/2>&1/g, ''))) return 'output redirection is not allowed';
  for (const segment of split(command)) {
    const reason = checkSegment(segment);
    if (reason) return reason;
  }
  return null;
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
  const guard = GUARDED.get(input?.agent_type);
  if (!guard) process.exit(0);
  planOnly = guard.planOnly;
  const { checks } = readSettings(process.env.CLAUDE_PROJECT_DIR || input?.cwd || process.cwd());
  declared = new Set(checks.flatMap(split).map((s) => s.trim().replace(/\s+/g, ' ')).filter(Boolean));
  const command = input?.tool_input?.command;
  if (typeof command !== 'string') block('missing tool_input.command');
  const reason = checkCommand(command);
  if (reason) block(reason);
  process.exit(0);
});
