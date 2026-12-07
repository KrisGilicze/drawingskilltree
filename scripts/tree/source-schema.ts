import { z } from 'zod'

/** Lowercase segments separated by `-`, `_` or `.`, e.g. `line.fundamentals.ghosting`. */
export const ID_PATTERN = /^[a-z0-9]+(?:[-_.][a-z0-9]+)*$/

const id = z
  .string()
  .regex(ID_PATTERN, 'must be lowercase letters/digits, separated by "-", "_" or "."')

const name = z.string().trim().min(1)
const description = z.string().trim().min(1).optional()

const node = z.strictObject({ id, name, description })

const level = z.strictObject({
  id,
  name,
  description,
  nodes: z.array(node).min(1, 'a level needs at least one node'),
})

const branch = z.strictObject({
  id,
  name,
  description,
  requires: z.array(id).default([]),
  levels: z.array(level).min(1, 'a branch needs at least one level'),
})

/** Schema of the hand-written `skill-tree.yaml`. */
export const sourceTreeSchema = z.strictObject({
  version: z.literal(1),
  branches: z.array(branch).min(1, 'the tree needs at least one branch'),
  /** Ids that were removed on purpose. They may never be reused. */
  retired: z.array(id).default([]),
})

export type SourceTree = z.infer<typeof sourceTreeSchema>
