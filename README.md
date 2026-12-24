# digest-marketplace

A [Claude Code](https://code.claude.com/docs) plugin marketplace for spec-driven development, TypeScript skills,
architecture review and research. Two of the plugins belong to
[DevDigest](https://github.com/ai-agentic-engineering-neo/dev-digest), a local AI pull request reviewer.

## Plugins

| Plugin | What it adds | Works in |
|---|---|---|
| [frontend-kit](plugins/frontend-kit) | React and Next.js skills: code layout, best practices, component tests | any repository |
| [ts-quality](plugins/ts-quality) | TypeScript, Zod, unit testing and web security skills | any repository |
| [backend-kit](plugins/backend-kit) | Fastify, Drizzle and PostgreSQL skills; onion architecture rules with an opt-in checker | any repository |
| [research-tools](plugins/research-tools) | A read-only agent that answers questions with sources | any repository |
| [architecture-review](plugins/architecture-review) | A read-only agent that checks a change against your documented architecture | any repository |
| [sdd-engineering](plugins/sdd-engineering) | Agents and skills for spec-driven development: spec, plan, code, review, tests, docs | any repository |
| [pr-self-review](plugins/pr-self-review) | A review of your branch before a pull request, with a gate | DevDigest, or any repository you set up |
| [devdigest-mcp](plugins/devdigest-mcp) | MCP server for a running DevDigest | any repository, needs a local DevDigest |

## Install

In a terminal:

```sh
claude plugin marketplace add https://github.com/inc198107/digest-marketplace.git
claude plugin install sdd-engineering@digest-marketplace
```

Or inside Claude Code: `/plugin marketplace add https://github.com/inc198107/digest-marketplace.git`, then
`/plugin`.

The short form `inc198107/digest-marketplace` also works, but Claude Code then looks for the released versions of
dependencies over SSH. Without an SSH key for GitHub it shows a warning and installs them from `main`.

Claude Code also installs the plugins that a plugin depends on. Add `--scope project` to share a plugin with
everyone who works in a repository.

The minimum Claude Code version is 2.1.110, and 2.1.139 for the plugins with hooks. Each plugin has a
`COMPATIBILITY.md` with the details.

> **Note:** plugins can run code on your computer. `backend-kit`, `sdd-engineering` and `pr-self-review` contain
> hooks, and `devdigest-mcp` starts a local server. See [Security](docs/SECURITY.md).

## Update

```sh
claude plugin marketplace update digest-marketplace
claude plugin update sdd-engineering@digest-marketplace
```

Automatic updates are off by default for this marketplace. You can turn them on in `/plugin`, on the
Marketplaces tab. [Releases](docs/RELEASES.md) describes the versions, the release channels and how to go back.

`sdd-workflow` is now `sdd-engineering`. If you had it, run
`claude plugin install sdd-engineering@digest-marketplace` once after the update. Two of its agents moved: `researcher` to `research-tools` and
`architecture-reviewer` to `architecture-review`.

## Moving from a `.claude/` folder

If your DevDigest checkout still has these skills, agents and hooks in `.claude/`, both copies load and the
hooks run twice. Remove the originals after you install the plugins.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[MIT](LICENSE). Some skills come from other projects; each plugin lists them in its third-party notices.
