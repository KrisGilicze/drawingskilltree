import type { CompiledTree } from './types.ts'

/**
 * Computes a bottom-up tree layout, independent of any rendering library.
 *
 * Every branch is a column: a branch card at the bottom, its levels stacked on
 * top (level 1 lowest). Branches without requirements stand side by side on the
 * ground; a branch with requirements starts above the highest of its required
 * branches and is centered over them. Screen y grows downwards, so "up" is negative.
 */

export const COLUMN_WIDTH = 260
export const BRANCH_CARD_HEIGHT = 70
export const LEVEL_HEADER_HEIGHT = 44
export const NODE_ROW_HEIGHT = 30
export const VERTICAL_GAP = 50

export interface Box {
  x: number
  y: number
  height: number
}

export interface LayoutEdge {
  id: string
  source: string
  target: string
  /** `branch` edges connect a required branch to the one it unlocks. */
  kind: 'level' | 'branch'
}

export interface TreeLayout {
  branches: Record<string, Box>
  levels: Record<string, Box>
  edges: LayoutEdge[]
}

export function levelHeight(nodeCount: number): number {
  return LEVEL_HEADER_HEIGHT + nodeCount * NODE_ROW_HEIGHT
}

export function layoutTree(tree: CompiledTree): TreeLayout {
  const byId = new Map(tree.branches.map((b) => [b.id, b]))
  const layout: TreeLayout = { branches: {}, levels: {}, edges: [] }

  /** Vertical extent of each placed branch column, as [top, bottom] in screen coordinates. */
  const columns = new Map<string, { x: number; top: number; bottom: number }>()
  let nextGroundColumn = 0

  const overlaps = (x: number, top: number, bottom: number) =>
    [...columns.values()].some(
      (c) => Math.abs(c.x - x) < COLUMN_WIDTH && top < c.bottom && bottom > c.top,
    )

  const place = (branchId: string) => {
    if (columns.has(branchId)) return
    const branch = byId.get(branchId)!
    branch.requires.forEach(place)

    const height =
      BRANCH_CARD_HEIGHT +
      branch.levelIds.reduce(
        (sum, id) => sum + VERTICAL_GAP + levelHeight(tree.levels[id].nodeIds.length),
        0,
      )

    let x: number
    let bottom: number
    if (branch.requires.length === 0) {
      x = nextGroundColumn++ * COLUMN_WIDTH
      bottom = 0
    } else {
      const required = branch.requires.map((id) => columns.get(id)!)
      x = required.reduce((sum, c) => sum + c.x, 0) / required.length
      bottom = Math.min(...required.map((c) => c.top)) - VERTICAL_GAP * 1.5
    }
    // Shift right until the column does not collide with an already placed one.
    while (overlaps(x, bottom - height, bottom)) x += COLUMN_WIDTH / 2

    columns.set(branchId, { x, top: bottom - height, bottom })

    // Branch card at the bottom, then levels upwards.
    let y = bottom - BRANCH_CARD_HEIGHT
    layout.branches[branchId] = { x, y, height: BRANCH_CARD_HEIGHT }

    let previous = branchId
    for (const levelId of branch.levelIds) {
      const h = levelHeight(tree.levels[levelId].nodeIds.length)
      y -= VERTICAL_GAP + h
      layout.levels[levelId] = { x, y, height: h }
      layout.edges.push({ id: `${previous}->${levelId}`, source: previous, target: levelId, kind: 'level' })
      previous = levelId
    }

    for (const req of branch.requires) {
      const reqLevels = byId.get(req)!.levelIds
      const topLevel = reqLevels[reqLevels.length - 1]
      layout.edges.push({ id: `${topLevel}->${branchId}`, source: topLevel, target: branchId, kind: 'branch' })
    }
  }

  // Ground branches first so they get the left-most columns in file order.
  for (const b of tree.branches) if (b.requires.length === 0) place(b.id)
  for (const b of tree.branches) place(b.id)

  return layout
}
