import type { CompiledTree } from './types.ts'

export type Status = 'locked' | 'unlocked' | 'completed'

export interface TreeState {
  branches: Record<string, BranchState>
  levels: Record<string, Status>
  nodes: Record<string, Status>
}

export interface BranchState {
  status: Status
  /** Number of levels that count as completed (only unlocked levels count). */
  completedLevels: number
}

/**
 * Derives what is locked, unlocked and completed from the tree and the set of
 * ticked-off node ids. Nothing derived here is ever persisted.
 *
 * - A branch without `requires` is unlocked from the start; otherwise all
 *   required branches must be completed.
 * - Within an unlocked branch, level 1 is unlocked and level n unlocks once
 *   level n-1 is completed.
 * - A level is completed when it is unlocked and all of its nodes are ticked off.
 *   Ticks inside a locked level are kept but have no effect.
 * - A branch is completed when all of its levels are completed.
 *
 * Ids in `completed` that the tree no longer knows are ignored.
 */
export function computeTreeState(tree: CompiledTree, completed: ReadonlySet<string>): TreeState {
  const state: TreeState = { branches: {}, levels: {}, nodes: {} }
  const byId = new Map(tree.branches.map((b) => [b.id, b]))

  // Branches may require branches that come later in the file, so resolve recursively.
  // The compiler guarantees there are no cycles.
  const resolve = (branchId: string): BranchState => {
    const existing = state.branches[branchId]
    if (existing) return existing

    const branch = byId.get(branchId)
    if (!branch) throw new Error(`Unknown branch "${branchId}"`)

    const branchUnlocked = branch.requires.every((req) => resolve(req).status === 'completed')
    let unlocked = branchUnlocked
    let completedLevels = 0

    for (const levelId of branch.levelIds) {
      const level = tree.levels[levelId]
      const levelDone = unlocked && level.nodeIds.every((id) => completed.has(id))

      state.levels[levelId] = !unlocked ? 'locked' : levelDone ? 'completed' : 'unlocked'
      for (const nodeId of level.nodeIds) {
        state.nodes[nodeId] = !unlocked ? 'locked' : completed.has(nodeId) ? 'completed' : 'unlocked'
      }

      if (levelDone) completedLevels++
      // The next level is only unlocked if this one is done.
      unlocked = levelDone
    }

    const status: Status = !branchUnlocked
      ? 'locked'
      : completedLevels === branch.levelIds.length
        ? 'completed'
        : 'unlocked'
    const result: BranchState = { status, completedLevels }
    state.branches[branchId] = result
    return result
  }

  for (const branch of tree.branches) resolve(branch.id)
  return state
}

/** Whether a node can currently be ticked off or unticked. */
export function canToggle(state: TreeState, nodeId: string): boolean {
  const status = state.nodes[nodeId]
  return status === 'unlocked' || status === 'completed'
}
