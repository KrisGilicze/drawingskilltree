import { parseDocument } from 'yaml'
import { z } from 'zod'
import type {
  CompiledBranch,
  CompiledLevel,
  CompiledNode,
  CompiledTree,
  IdKind,
  IdLock,
} from '../../src/tree/types.ts'
import { sourceTreeSchema, type SourceTree } from './source-schema.ts'

export type CompileResult =
  | { ok: true; tree: CompiledTree; lock: IdLock; addedIds: string[] }
  | { ok: false; errors: string[] }

export const EMPTY_LOCK: IdLock = { version: 1, ids: {} }

const lockSchema = z.strictObject({
  version: z.literal(1),
  ids: z.record(z.string(), z.enum(['branch', 'level', 'node'])),
})

/** Parses the content of the lock file. Throws on invalid content. */
export function parseLock(json: string): IdLock {
  return lockSchema.parse(JSON.parse(json))
}

/** Serializes a lock with sorted ids, so diffs stay small and stable. */
export function serializeLock(lock: IdLock): string {
  const ids = Object.fromEntries(
    Object.entries(lock.ids).sort(([a], [b]) => a.localeCompare(b)),
  )
  return JSON.stringify({ version: lock.version, ids }, null, 2) + '\n'
}

/**
 * Compiles the YAML source into the app's tree format and checks it against
 * the lock of previously published ids. Pure: no file system access.
 */
export function compileTree(yamlText: string, previousLock: IdLock): CompileResult {
  const doc = parseDocument(yamlText)
  if (doc.errors.length > 0) {
    return { ok: false, errors: doc.errors.map((e) => `YAML: ${e.message}`) }
  }

  const parsed = sourceTreeSchema.safeParse(doc.toJS())
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => `${formatPath(i.path)}: ${i.message}`),
    }
  }

  const source = parsed.data
  const errors: string[] = []

  const kinds = collectIds(source, errors)
  checkRequires(source, errors)
  checkAgainstLock(source, kinds, previousLock, errors)

  if (errors.length > 0) return { ok: false, errors }

  const addedIds = [...kinds.keys()].filter((id) => !(id in previousLock.ids))
  const lock: IdLock = {
    version: 1,
    ids: { ...previousLock.ids, ...Object.fromEntries(kinds) },
  }

  return { ok: true, tree: buildTree(source), lock, addedIds }
}

/** Returns every id with its kind; reports ids that are used more than once. */
function collectIds(source: SourceTree, errors: string[]): Map<string, IdKind> {
  const kinds = new Map<string, IdKind>()
  const add = (id: string, kind: IdKind) => {
    const existing = kinds.get(id)
    if (existing) {
      errors.push(`Duplicate id "${id}" (used by a ${existing} and a ${kind})`)
    } else {
      kinds.set(id, kind)
    }
  }

  for (const branch of source.branches) {
    add(branch.id, 'branch')
    for (const level of branch.levels) {
      add(level.id, 'level')
      for (const node of level.nodes) add(node.id, 'node')
    }
  }
  return kinds
}

function checkRequires(source: SourceTree, errors: string[]): void {
  const branchIds = new Set(source.branches.map((b) => b.id))

  for (const branch of source.branches) {
    for (const req of branch.requires) {
      if (req === branch.id) {
        errors.push(`Branch "${branch.id}" requires itself`)
      } else if (!branchIds.has(req)) {
        errors.push(`Branch "${branch.id}" requires unknown branch "${req}"`)
      }
    }
  }

  // Cycle detection (depth-first search with an explicit path).
  const requires = new Map(source.branches.map((b) => [b.id, b.requires]))
  const done = new Set<string>()
  const reported = new Set<string>()

  const visit = (id: string, path: string[]) => {
    if (done.has(id)) return
    const cycleStart = path.indexOf(id)
    if (cycleStart !== -1) {
      const cycle = [...path.slice(cycleStart), id]
      const key = [...cycle.slice(0, -1)].sort().join(',')
      if (!reported.has(key)) {
        reported.add(key)
        errors.push(`Branch requirements form a cycle: ${cycle.join(' → ')}`)
      }
      return
    }
    for (const req of requires.get(id) ?? []) {
      if (req !== id && requires.has(req)) visit(req, [...path, id])
    }
    done.add(id)
  }

  for (const branch of source.branches) visit(branch.id, [])
}

function checkAgainstLock(
  source: SourceTree,
  kinds: Map<string, IdKind>,
  lock: IdLock,
  errors: string[],
): void {
  const retired = new Set(source.retired)

  for (const id of retired) {
    if (kinds.has(id)) {
      errors.push(`Id "${id}" is listed under "retired" and cannot be used again`)
    }
  }

  for (const [id, lockedKind] of Object.entries(lock.ids)) {
    const kind = kinds.get(id)
    if (kind === undefined) {
      if (!retired.has(id)) {
        errors.push(
          `The ${lockedKind} "${id}" was removed. Saved progress may refer to it. ` +
            `If this is intended, add "${id}" to "retired" in the tree file; ` +
            `if you renamed it, keep the old id and only change "name".`,
        )
      }
    } else if (kind !== lockedKind) {
      errors.push(`Id "${id}" used to be a ${lockedKind} and is now a ${kind}; ids cannot change kind`)
    }
  }
}

function buildTree(source: SourceTree): CompiledTree {
  const branches: CompiledBranch[] = []
  const levels: Record<string, CompiledLevel> = {}
  const nodes: Record<string, CompiledNode> = {}

  for (const branch of source.branches) {
    branches.push(
      withDescription(
        {
          id: branch.id,
          name: branch.name,
          requires: branch.requires,
          levelIds: branch.levels.map((l) => l.id),
        },
        branch.description,
      ),
    )

    branch.levels.forEach((level, index) => {
      levels[level.id] = withDescription(
        {
          id: level.id,
          name: level.name,
          branchId: branch.id,
          index,
          nodeIds: level.nodes.map((n) => n.id),
        },
        level.description,
      )

      for (const node of level.nodes) {
        nodes[node.id] = withDescription(
          { id: node.id, name: node.name, branchId: branch.id, levelId: level.id },
          node.description,
        )
      }
    })
  }

  return { version: 1, branches, levels, nodes }
}

/** Adds `description` only when present, so the output has no `undefined` keys. */
function withDescription<T extends object>(obj: T, description: string | undefined): T {
  return description === undefined ? obj : { ...obj, description }
}

function formatPath(path: PropertyKey[]): string {
  if (path.length === 0) return '(root)'
  return path
    .map((p, i) => (typeof p === 'number' ? `[${p}]` : i === 0 ? String(p) : `.${String(p)}`))
    .join('')
}
