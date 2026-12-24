#!/usr/bin/env node
/**
 * Print tokens, API turns, tool calls, cost, latency and score of every run of an eval, and the medians.
 * The eval report has no tokens, so they come from the kept trace of each run.
 *
 * Usage: claude plugin eval ... --keep-temp --output-dir <dir>
 *        node scripts/eval-metrics.mjs <dir>... [--json]
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { json: { type: 'boolean', default: false } } });

/**
 * Read the numbers of one run from its trace. Sub-agents are included.
 * @param {string} file Trace, one JSON message per line.
 * @param {string} startedAt Start of the run.
 * @returns {Record<string, any>} Metrics.
 */
function readTrace(file, startedAt) {
  const rows = readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  const init = rows.find((r) => r.type === 'system' && r.subtype === 'init');
  const result = rows.findLast((r) => r.type === 'result');
  if (!result) throw new Error(`${file}: the run has no result`);
  const messages = rows.filter((r) => r.type === 'assistant' && Array.isArray(r.message?.content));
  const tools = new Map(messages.flatMap((r) => r.message.content).filter((c) => c.type === 'tool_use').map((c) => [c.id, c]));
  const models = Object.entries(result.modelUsage ?? {});
  const sum = (/** @type {string} */ key) => models.reduce((total, [, usage]) => total + (/** @type {any} */ (usage)[key] ?? 0), 0);
  return {
    input: sum('inputTokens'),
    cacheWrite: sum('cacheCreationInputTokens'),
    cacheRead: sum('cacheReadInputTokens'),
    output: sum('outputTokens'),
    turns: new Set(messages.map((r) => r.message.id)).size,
    tools: tools.size,
    cost: result.total_cost_usd,
    // Agents may work in the background between two results, so only the clock gives the latency.
    seconds: Math.round((Date.parse(result.written_at) - Date.parse(startedAt)) / 1000),
    agents: [...tools.values()].filter((c) => c.name === 'Agent' || c.name === 'Task').map((c) => c.input.subagent_type),
    models: models.map(([name, usage]) => `${name} $${/** @type {any} */ (usage).costUSD.toFixed(3)}`),
    pluginErrors: init?.plugin_errors ?? [],
  };
}

const median = (/** @type {number[]} */ list) => {
  const sorted = [...list].sort((a, b) => a - b);
  const half = sorted.length / 2;
  return sorted.length % 2 ? sorted[Math.floor(half)] : (sorted[half - 1] + sorted[half]) / 2;
};

/** @type {Map<string, any[]>} */
const cases = new Map();
for (const dir of positionals) {
  const report = JSON.parse(readFileSync(dir.endsWith('.json') ? dir : join(dir, 'aggregate-result.json'), 'utf8'));
  for (const item of report.cases) {
    for (const [arm, runs] of Object.entries(item.arms)) {
      for (const run of /** @type {any[]} */ (runs)) {
        if (!run.tracePath || !existsSync(run.tracePath)) throw new Error(`${item.name}: no trace; run the eval with --keep-temp`);
        const key = `${item.name}${arm === 'with' ? '' : ` (${arm})`}`;
        cases.set(key, [...(cases.get(key) ?? []), { ...readTrace(run.tracePath, run.startedAt), score: run.score, error: run.error }]);
      }
    }
  }
}

const COLUMNS = ['input', 'cacheWrite', 'cacheRead', 'output', 'turns', 'tools', 'cost', 'seconds', 'score'];
const summary = Object.fromEntries([...cases].map(([name, runs]) => [name, { runs, median: Object.fromEntries(COLUMNS.map((c) => [c, median(runs.map((r) => r[c]))])) }]));
if (values.json) console.log(JSON.stringify(summary, null, 2));
else {
  const cell = (/** @type {string} */ c, /** @type {number} */ v) => (c === 'cost' ? v.toFixed(3) : c === 'score' ? v.toFixed(2) : v.toLocaleString('en-US'));
  for (const [name, { runs, median: mid }] of Object.entries(summary)) {
    console.log(`\n### ${name}\n\n| Run | ${COLUMNS.join(' | ')} |\n|---|${COLUMNS.map(() => '---:|').join('')}`);
    runs.forEach((r, i) => console.log(`| ${i + 1} | ${COLUMNS.map((c) => cell(c, r[c])).join(' | ')} |`));
    console.log(`| Median | ${COLUMNS.map((c) => cell(c, mid[c])).join(' | ')} |\n`);
    runs.forEach((r, i) => console.log(`Run ${i + 1}: agents ${r.agents.join(', ') || 'none'}; models ${r.models.join(', ')}${r.pluginErrors.length ? `; PLUGIN ERRORS ${JSON.stringify(r.pluginErrors)}` : ''}${r.error ? `; ERROR ${r.error}` : ''}`));
  }
}
