# Roadmap

Ordered by priority. Auth and the final visual design come late on purpose:
first make the tree itself useful, then make it persistent across devices, then pretty.

| # | Milestone | Status |
|---|-----------|--------|
| 0 | Project setup | ✅ done |
| 1 | Tree compiler | ✅ done |
| 2 | MVP: visual tree, in-memory progress | ✅ done |
| 3 | Local persistence | next |
| 4 | Real tree content | |
| 5 | Navigation & usability | |
| 6 | Google login + Drive sync | |
| 7 | Visual design | |
| 8 | Journal features | |

## 0 – Project setup ✅

Vite + React + TypeScript, Bun, ESLint, Vitest, GitHub Actions deploy to Pages on push to `main`.

## 1 – Tree compiler ✅

`skill-tree.yaml` → validated, id-locked `src/generated/tree.json`
(`bun run tree:build` / `tree:check`).

## 2 – MVP ✅

- Unlock logic as a pure, tested function (`src/tree/progress.ts`).
- Bottom-up layout (`src/tree/layout.ts`), rendered with React Flow.
- Tick off skills, levels and branches unlock accordingly, details panel, reset.
- Placeholder tree with 7 branches and 3–4 levels each.
- Progress lives in React state only and is lost on reload.

## 3 – Local persistence

- Introduce the save-state format from the plan (`progress.json`: `schemaVersion`,
  node id → `completedAt`) and a small storage interface (`load` / `save`).
- First implementation: `localStorage`. The interface is what Drive sync plugs into later.
- Export / import progress as a JSON file (backup, moving between browsers).
- Tests: loading old/unknown ids, schema version handling.

## 4 – Real tree content

- Replace the placeholder branches with the real curriculum.
- Reset `skill-tree.lock.json` once before the first real use (no saved progress exists yet).
- Optional per-node fields if useful: exercise instructions, links/references, suggested time.

## 5 – Navigation & usability

- Jump to a branch, "focus on what's unlocked" view, minimap.
- Better layout for wide trees (avoid long cross-edges), possibly a layout library (elkjs/dagre).
- Mobile / touch friendliness, keyboard navigation.

## 6 – Google login + Drive sync

- Google Cloud project, OAuth client ID, consent screen in Testing mode.
- Google Identity Services token client, scope `drive.appdata`.
- Storage implementation that reads/writes `progress.json` in the Drive `appDataFolder`,
  with `localStorage` as cache and simple conflict handling (last write wins, merge by node).
- Works without login (local only); login enables sync.

## 7 – Visual design

- Proper visual language for the tree (skill-tree / game feel), icons per branch,
  unlock animations, light/dark theme.

## 8 – Journal features (ideas)

- Notes per skill, completion date history.
- Attach photos of drawings (stored in Drive).
- Timeline / streaks of practice.
