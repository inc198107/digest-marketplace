#!/usr/bin/env bash
# A small command-line to-do app. Both cases use the same files; keep the two copies equal.
set -euo pipefail
mkdir -p src test
cat > package.json <<'F'
{ "name": "todo-cli", "version": "1.0.0", "type": "module", "bin": { "todo": "src/cli.js" }, "scripts": { "test": "node --test" } }
F
cat > README.md <<'F'
# todo-cli

A to-do list for the terminal. Tasks are stored in `tasks.json` in the current folder.

- `todo add <text>` adds a task
- `todo list [--json]` shows all tasks in the order they were added
- `todo done <id>` marks a task as done

Rules: no dependencies. `src/tasks.js` holds the logic and never reads files or prints; `src/cli.js` does both.
F
cat > src/tasks.js <<'F'
export function addTask(tasks, text) {
  if (!text?.trim()) throw new Error('Task text is required');
  const id = tasks.reduce((max, task) => Math.max(max, task.id), 0) + 1;
  return [...tasks, { id, text: text.trim(), done: false }];
}

export function completeTask(tasks, id) {
  if (!tasks.some((task) => task.id === id)) throw new Error(`No task with id ${id}`);
  return tasks.map((task) => (task.id === id ? { ...task, done: true } : task));
}

export function formatTasks(tasks) {
  if (tasks.length === 0) return 'No tasks yet';
  return tasks.map((task) => `${task.id}. [${task.done ? 'x' : ' '}] ${task.text}`).join('\n');
}
F
cat > src/cli.js <<'F'
#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { addTask, completeTask, formatTasks } from './tasks.js';

const FILE = 'tasks.json';
const [command, ...args] = process.argv.slice(2);
const tasks = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : [];
const save = (next) => writeFileSync(FILE, JSON.stringify(next, null, 2));

try {
  if (command === 'add') save(addTask(tasks, args.join(' ')));
  else if (command === 'done') save(completeTask(tasks, Number(args[0])));
  else if (command === 'list') console.log(args.includes('--json') ? JSON.stringify(tasks) : formatTasks(tasks));
  else throw new Error('Usage: todo add <text> | list [--json] | done <id>');
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
F
cat > test/tasks.test.js <<'F'
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addTask, completeTask, formatTasks } from '../src/tasks.js';

test('adds a task with the next id', () => {
  assert.deepEqual(addTask([{ id: 4, text: 'a', done: false }], ' b ')[1], { id: 5, text: 'b', done: false });
});

test('rejects an unknown id', () => {
  assert.throws(() => completeTask([], 1), /No task with id 1/);
});

test('shows a message for an empty list', () => {
  assert.equal(formatTasks([]), 'No tasks yet');
});
F
