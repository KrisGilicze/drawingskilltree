# Drawing Skill Tree – Plan

A private drawing journal built around a skill tree. Each branch is a drawing skill
(e.g. line work, perspective, figures), and each branch has 3–5 levels
(e.g. Fundamentals → Advanced → Master). Progress is ticked off manually; there is
no verification.

## Goals

- The skill tree is defined in a human-friendly source file (YAML) in this repo.
- A compile step turns it into an internal JSON that the frontend renders.
- Progress is persisted per user, without a backend we have to run.
- Adding branches/nodes never breaks existing save states.
- Only the repo owner can change the tree (it lives in git).

## Architecture

```
skill-tree.yaml ──(scripts/build-tree.ts)──▶ src/generated/tree.json ──▶ React app
                         │                                                  │
                  skill-tree.lock.json (guard)                    Google Drive appDataFolder
                                                               (progress.json)
```

- **Frontend:** Vite + React + TypeScript, static SPA.
- **Hosting:** public GitHub repo + GitHub Pages, deployed by GitHub Actions on push to `main`.
- **Package manager / runner:** Bun.
- **Visualization:** React Flow (`@xyflow/react`) with our own layout (branches as columns,
  levels bottom → top). Kept swappable.
- **Data fetching / caching:** TanStack Query, with a `localStorage` cache for offline/fast start.
- **Tests:** Vitest, focused on the unlock logic and the tree compiler.

## Auth & persistence

- **Google Identity Services** (token client, browser only) with scope
  `https://www.googleapis.com/auth/drive.appdata`.
- Progress is stored as `progress.json` in the app's hidden Drive `appDataFolder`.
  The app cannot see any other Drive files.
- Setup: a Google Cloud project with an OAuth client ID (Web), consent screen in
  "Testing" mode, owner added as test user, authorized JS origins:
  `http://localhost:5173` and `https://<user>.github.io`.
- Known trade-off: access tokens last ~1 h; re-auth is usually silent but may show a popup.

## Tree source format (`skill-tree.yaml`)

```yaml
version: 1                       # format version of this file (our own, YAML has none)
branches:
  - id: line                     # stable, hand-written, never reused
    name: Linienführung
    # no `requires` → available from the start
    levels:
      - id: line.fundamentals
        name: Fundamentals
        nodes:
          - id: line.fundamentals.ghosting
            name: Ghosting
            description: 50 gerade Linien mit Ghosting-Technik
  - id: perspective
    name: Perspektive
    requires: [line]             # one or more branch ids that must be completed first
    levels: [...]
```

Notes on YAML: the file declares no schema version by itself, so we add our own
`version` field. Indentation width is free in YAML (only consistent within a block,
no tabs); `.editorconfig` pins it to 2 spaces.

## Unlock rules

1. A **node** can be ticked off only if its level is unlocked.
2. **Levels** within a branch are strictly sequential: level _n_ is unlocked once
   every node of level _n − 1_ is completed. Level 1 is unlocked when the branch is.
3. A **branch** without `requires` is unlocked from the start. A branch with
   `requires` is unlocked once every required branch is fully completed.
4. Locked/unlocked is always **derived** from tree + progress at runtime, never stored.

## Compiler (`scripts/build-tree.ts`)

Runs automatically before `dev`/`build` and manually via `bun run tree:build`.
`bun run tree:check` validates without writing and fails if the lock is out of date (used in CI).
The compile logic is a pure function in `scripts/tree/compile.ts`; output types live in
`src/tree/types.ts` and are shared with the app.

1. Parse YAML, validate with `zod`.
2. Check that all ids are unique and `requires` references exist; detect cycles.
3. Compare against the committed `skill-tree.lock.json`: if a previously known id is
   missing, fail unless it is listed under `retired` in `skill-tree.yaml`. Retired ids
   can never be reused, and an id can never change its kind (branch/level/node).
   New ids are appended to the lock.
4. Emit `src/generated/tree.json` (normalized, with parent references). Not committed.

## Save state (`progress.json`)

```json
{
  "schemaVersion": 1,
  "nodes": {
    "line.fundamentals.ghosting": { "completedAt": "2026-12-07T10:00:00Z" }
  }
}
```

- Keyed by node id only, only facts (what was completed and when).
- Unknown ids (retired nodes) are kept but ignored → no data loss.
- New nodes/branches simply show up as locked/unlocked → no migration.
- `schemaVersion` is only bumped if the shape of this file itself changes.

## Milestones

1. **Setup** – Vite/React/TS, Bun, Vitest, ESLint, Pages deploy. ✅
2. **Tree compiler** – YAML schema, validation, id lock, generated JSON, tests. ✅
3. **Unlock logic** – pure functions + tests.
4. **Visualization** – React Flow tree, tick off nodes, local progress (`localStorage`).
5. **Google login + Drive sync** – GIS token client, read/write `progress.json`.
6. **Polish** – real tree content, styling, notes per node (optional).
