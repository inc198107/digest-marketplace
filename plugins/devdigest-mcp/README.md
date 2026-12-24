# devdigest-mcp

MCP server that gives Claude Code six tools over a locally running
[DevDigest](https://github.com/ai-agentic-engineering-neo/dev-digest). It is a thin client of the DevDigest
API and holds no state and no secrets.

| Tool | What it does |
|---|---|
| `list_agents` | Lists the review agents |
| `run_agent_on_pr` | Runs one agent on a pull request and waits for the result. **Calls a paid LLM** |
| `get_findings` | Findings of a finished review |
| `get_conventions` | Conventions extracted from a connected repository |
| `get_blast_radius` | What a pull request can break: changed symbols, callers, endpoints, jobs |
| `get_pr_brief` | The stored brief of a pull request |

In permission rules the tools are named `mcp__plugin_devdigest-mcp_devdigest__<tool>`. Keep
`run_agent_on_pr` on "ask".

## Install

```sh
claude plugin marketplace add inc198107/digest-marketplace
claude plugin install devdigest-mcp@digest-marketplace
```

Node 22 or later is required, and the DevDigest API must be running (`./scripts/dev.sh` in DevDigest).

> **Note:** a DevDigest checkout already registers this server in its own `.mcp.json`. Inside it you do not
> need this plugin; use the plugin to reach DevDigest from other projects.

## Settings

Set these variables before you start `claude` to change the defaults.

| Variable | Default |
|---|---|
| `DEVDIGEST_API_URL` | `http://localhost:3001` |
| `DEVDIGEST_WEB_URL` | `http://localhost:3000` |
| `DEVDIGEST_MCP_RUN_TIMEOUT_MS` | `600000` |

## The bundle

`dist/server.mjs` is built from `mcp/` of DevDigest at commit `7f294a7`. Do not edit it by hand. To rebuild it
from a DevDigest checkout with installed dependencies, run in the marketplace repository:

```sh
node scripts/build-mcp.mjs <path to dev-digest>
```

The licences of the bundled packages are in [THIRD_PARTY_LICENSES.txt](THIRD_PARTY_LICENSES.txt).

## Versions

See [CHANGELOG.md](CHANGELOG.md) and [COMPATIBILITY.md](COMPATIBILITY.md).
