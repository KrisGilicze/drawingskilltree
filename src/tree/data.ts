import treeJson from '../generated/tree.json'
import type { CompiledTree } from './types.ts'

/** The compiled skill tree. Generated from skill-tree.yaml by `bun run tree:build`. */
export const tree = treeJson as CompiledTree
