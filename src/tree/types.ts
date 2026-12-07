/**
 * The compiled skill tree, as emitted by `scripts/build-tree.ts` into
 * `src/generated/tree.json`. This is the only tree format the app reads.
 */
export interface CompiledTree {
  version: 1
  /** Branches in the order they appear in the source file. */
  branches: CompiledBranch[]
  levels: Record<string, CompiledLevel>
  nodes: Record<string, CompiledNode>
}

export interface CompiledBranch {
  id: string
  name: string
  description?: string
  /** Branch ids that must be fully completed before this branch unlocks. Empty = available from the start. */
  requires: string[]
  /** Level ids, lowest (first to unlock) first. */
  levelIds: string[]
}

export interface CompiledLevel {
  id: string
  name: string
  description?: string
  branchId: string
  /** 0-based position within the branch. */
  index: number
  nodeIds: string[]
}

export interface CompiledNode {
  id: string
  name: string
  description?: string
  branchId: string
  levelId: string
}

export type IdKind = 'branch' | 'level' | 'node'

/**
 * Every id ever published, with its kind. Committed to git so that the compiler
 * can detect ids that disappear (which would orphan saved progress).
 */
export interface IdLock {
  version: 1
  ids: Record<string, IdKind>
}
