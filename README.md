# Drawing Skill Tree

A private drawing journal organized as a skill tree. See [docs/plan.md](docs/plan.md).

## Development

```sh
bun install
bun run dev        # start dev server
bun run test       # run tests
bun run lint       # lint
bun run build      # production build
```

Deployed to GitHub Pages on every push to `main`.

## Editing the skill tree

1. Edit [skill-tree.yaml](skill-tree.yaml).
2. Run `bun run tree:build` (validates, updates `skill-tree.lock.json`, writes `src/generated/tree.json`).
3. Commit `skill-tree.yaml` and `skill-tree.lock.json`.

Ids are permanent. To remove a node, level or branch, add its id to `retired`.
