# Drawing Skill Tree

A personal drawing journal organized as a skill tree.

Drawing skills are branches (line work, perspective, light, figure, …). Each branch has
several levels (e.g. Fundamentals → Advanced → Master), and each level has a few skills
to tick off. Higher levels unlock once the level below is done, and some branches only
unlock after other branches are completed.

**Live:** https://krisgilicze.github.io/drawingskilltree/

> Status: MVP. Progress is kept in memory only and resets on reload.
> See the [roadmap](docs/roadmap.md).

## How it works

```
skill-tree.yaml ──▶ bun run tree:build ──▶ src/generated/tree.json ──▶ React app
                          │
                  skill-tree.lock.json
```

- **`skill-tree.yaml`** is the hand-written source of the tree.
- **`scripts/build-tree.ts`** validates it and compiles it into the JSON the app renders.
- **`skill-tree.lock.json`** records every id that was ever published. The build fails if
  an id disappears, so saved progress (which refers to ids) never silently breaks.
- **Unlock state** is always derived from the tree plus the set of ticked-off skills;
  it is never stored.

Details: [docs/plan.md](docs/plan.md).

## Tech

Vite · React · TypeScript · React Flow · zod · Vitest · Bun · GitHub Pages

## Development

Requires [Bun](https://bun.sh).

```sh
bun install
bun run dev          # dev server (builds the tree first)
bun run test         # unit tests
bun run lint         # ESLint
bun run build        # production build into dist/
bun run tree:build   # compile skill-tree.yaml
bun run tree:check   # validate only, fail if the lock file is out of date (CI)
```

## Editing the skill tree

1. Edit [skill-tree.yaml](skill-tree.yaml).
2. Run `bun run tree:build`.
3. Commit `skill-tree.yaml` **and** `skill-tree.lock.json`.

Rules:

- Ids are permanent. To rename something, change `name` and keep `id`.
- To remove a branch, level or skill, delete it and add its id to `retired`.
  Retired ids can never be reused.
- A branch without `requires` is available from the start.

## Deployment

Every push to `main` runs tree check, lint, tests and build in GitHub Actions and
deploys `dist/` to GitHub Pages.

## License

Proprietary, all rights reserved. See [LICENSE](LICENSE).
