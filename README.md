# digest-marketplace

A [Claude Code](https://code.claude.com/docs) plugin marketplace built around
[DevDigest](https://github.com/ai-agentic-engineering-neo/dev-digest), a local AI pull request reviewer.

## Plugins

| Plugin | What it adds | Works in |
|---|---|---|
| [frontend-kit](plugins/frontend-kit) | React and Next.js skills: code layout, best practices, component tests | any repository |
| [ts-quality](plugins/ts-quality) | TypeScript, Zod, unit testing and web security skills | any repository |
| [backend-kit](plugins/backend-kit) | Fastify, Drizzle and PostgreSQL skills; onion architecture rules with a checker | skills: any repository; checker: DevDigest |
| [sdd-workflow](plugins/sdd-workflow) | Agents and skills for spec-driven development | DevDigest |
| [pr-self-review](plugins/pr-self-review) | A review of your branch before a pull request, with a gate | DevDigest, or any repository you set up |
| [devdigest-mcp](plugins/devdigest-mcp) | MCP server for a running DevDigest | any repository, needs a local DevDigest |

## Install

In a terminal:

```sh
claude plugin marketplace add inc198107/digest-marketplace
claude plugin install frontend-kit@digest-marketplace
```

Or inside Claude Code: `/plugin marketplace add inc198107/digest-marketplace`, then `/plugin`.

`sdd-workflow` and `pr-self-review` also install the three skill plugins they depend on. Add
`--scope project` to share a plugin with everyone who works in a repository.

> **Note:** plugins can run code on your computer. `backend-kit`, `sdd-workflow` and `pr-self-review` contain
> hooks, and `devdigest-mcp` starts a local server. Read the README of a plugin before you install it.

## Update

```sh
claude plugin marketplace update digest-marketplace
claude plugin update frontend-kit@digest-marketplace
```

Automatic updates are off by default for this marketplace. You can turn them on in `/plugin`, on the
Marketplaces tab.

## Moving from a `.claude/` folder

If your DevDigest checkout still has these skills, agents and hooks in `.claude/`, both copies load and the
hooks run twice. Remove the originals after you install the plugins.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[MIT](LICENSE). Some skills come from other projects; each plugin lists them in its third-party notices.
