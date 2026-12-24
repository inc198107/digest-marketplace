---
tags: [pr-self-review]
plugins: ["../../../plugins/pr-self-review", "../../../plugins/frontend-kit", "../../../plugins/backend-kit", "../../../plugins/ts-quality"]
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill]
---

I ran `/pr-self-review:pr-self-review` and `plan.mjs` printed this (shortened). Don't run anything yet: tell me
exactly which subagents you will start and with which files, write out the full prompt for the
`onion-architecture` lane and for the `frontend-ui-architecture` lane, and tell me what you do
about anything else in this plan.

```json
{
  "runDir": "D:/repo/.git/pr-self-review/runs/20261125-101500-000",
  "branch": "feat/run-timeline",
  "base": { "ref": "origin/main", "sha": "d7d8216549eb0a82ac63016a0f9b83b84fbe819f" },
  "hooksInstalled": true,
  "counts": { "files": 6, "reviewed": 6, "lanes": 7, "checks": 5, "carried": 0 },
  "lanes": [
    { "id": "onion-architecture", "skill": "onion-architecture", "skillRef": "backend-kit:onion-architecture", "skillFile": null,
      "files": [ { "path": "server/src/modules/runs/routes.ts", "status": "A" }, { "path": "server/src/modules/runs/service.ts", "status": "U" } ] },
    { "id": "fastify-best-practices", "skill": "fastify-best-practices", "skillRef": "backend-kit:fastify-best-practices", "skillFile": null,
      "files": [ { "path": "server/src/modules/runs/routes.ts", "status": "A" } ] },
    { "id": "zod", "skill": "zod", "skillRef": "ts-quality:zod", "skillFile": null,
      "files": [ { "path": "server/src/vendor/shared/contracts/runs.ts", "status": "M" }, { "path": "client/src/vendor/shared/contracts/runs.ts", "status": "M" } ] },
    { "id": "frontend-ui-architecture", "skill": "frontend-ui-architecture", "skillRef": "frontend-kit:frontend-ui-architecture", "skillFile": null,
      "files": [ { "path": "client/src/app/repos/[repoId]/runs/RunTimeline.tsx", "status": "U" }, { "path": "client/src/lib/hooks/useRuns.ts", "status": "M" } ] },
    { "id": "react-best-practices", "skill": "react-best-practices", "skillRef": "frontend-kit:react-best-practices", "skillFile": null,
      "files": [ { "path": "client/src/app/repos/[repoId]/runs/RunTimeline.tsx", "status": "U" } ] },
    { "id": "security", "skill": "security", "skillRef": "ts-quality:security", "skillFile": null,
      "files": [ { "path": "server/src/modules/runs/routes.ts", "status": "A" }, { "path": "server/src/modules/runs/service.ts", "status": "U" }, { "path": "client/src/app/repos/[repoId]/runs/RunTimeline.tsx", "status": "U" }, { "path": "client/src/lib/hooks/useRuns.ts", "status": "M" } ] },
    { "id": "project-rules", "skill": "project-rules", "source": "builtin", "skillFile": "<plugin folder>/skills/pr-self-review/references/project-rules.md",
      "files": [ { "path": "client/src/app/repos/[repoId]/runs/RunTimeline.tsx", "status": "U" }, { "path": "client/src/lib/hooks/useRuns.ts", "status": "M" }, { "path": "server/src/modules/runs/routes.ts", "status": "A" }, { "path": "server/src/modules/runs/service.ts", "status": "U" }, { "path": "server/src/vendor/shared/contracts/runs.ts", "status": "M" }, { "path": "client/src/vendor/shared/contracts/runs.ts", "status": "M" } ] }
  ],
  "checks": [ { "id": "onion-boundaries" }, { "id": "server-typecheck" }, { "id": "server-unit-tests" }, { "id": "client-typecheck" }, { "id": "client-unit-tests" } ],
  "unroutedSkills": [ { "name": "css-guide", "description": "Styling rules for the studio: CSSProperties objects in styles.ts, CSS variables only, no hard-coded colours. Use when writing or reviewing component styles." } ],
  "missingSkills": [],
  "uncoveredFiles": []
}
```
