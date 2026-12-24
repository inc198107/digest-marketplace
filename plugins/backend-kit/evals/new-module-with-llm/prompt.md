---
tags: [onion-architecture]
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill]
---

Our backend is a Fastify 5 + Drizzle + Zod service. You can't open the repository, so go by this layout:

- feature modules in `src/modules/<name>/`, registered in `src/modules/index.ts`
- the container that builds repositories and adapters in `src/platform/container.ts`; it has `container.llm()`, which returns our LLM port
- Zod contracts that the web client also reads in `src/contracts/`
- every table has a `workspaceId`; `getContext(container, req)` returns the current one
- `src/modules/orders/` is the reference module; `src/modules/reports/` is old and has SQL in its routes

I need a new "labels" feature: users can create, list, rename and delete labels for pull requests in their workspace, and a `POST /pulls/:id/labels/suggest` endpoint asks the LLM to suggest up to five labels for a PR from its title and description. Don't write the code yet: tell me exactly which files to create or change, what goes in each one, how the pieces are wired together, and how you would test it.
