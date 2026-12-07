/**
 * Compiles skill-tree.yaml into src/generated/tree.json and updates skill-tree.lock.json.
 *
 *   bun run tree:build   compile and write outputs
 *   bun run tree:check   validate only; fails if the lock file is out of date (used in CI)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { EMPTY_LOCK, compileTree, parseLock, serializeLock } from './tree/compile.ts'

const root = resolve(import.meta.dirname, '..')
const SOURCE = resolve(root, 'skill-tree.yaml')
const LOCK = resolve(root, 'skill-tree.lock.json')
const OUTPUT = resolve(root, 'src/generated/tree.json')

const checkOnly = process.argv.includes('--check')

const listIds = (ids: string[]) =>
  ids.length <= 10 ? ids.join(', ') : `${ids.slice(0, 10).join(', ')} … (+${ids.length - 10} more)`

const previousLock = existsSync(LOCK) ? parseLock(readFileSync(LOCK, 'utf8')) : EMPTY_LOCK
const result = compileTree(readFileSync(SOURCE, 'utf8'), previousLock)

if (!result.ok) {
  console.error(`✗ skill-tree.yaml has ${result.errors.length} error(s):`)
  for (const error of result.errors) console.error(`  - ${error}`)
  process.exit(1)
}

const { tree, lock, addedIds } = result
const summary = `${tree.branches.length} branches, ${Object.keys(tree.levels).length} levels, ${Object.keys(tree.nodes).length} nodes`

if (checkOnly) {
  if (addedIds.length > 0) {
    console.error(
      `✗ skill-tree.lock.json is out of date (new ids: ${listIds(addedIds)}).\n` +
        `  Run "bun run tree:build" and commit the lock file.`,
    )
    process.exit(1)
  }
  console.log(`✓ skill-tree.yaml is valid (${summary})`)
  process.exit(0)
}

mkdirSync(dirname(OUTPUT), { recursive: true })
writeFileSync(OUTPUT, JSON.stringify(tree, null, 2) + '\n')
if (addedIds.length > 0 || !existsSync(LOCK)) writeFileSync(LOCK, serializeLock(lock))

console.log(`✓ Built tree: ${summary}`)
if (addedIds.length > 0) console.log(`  New ids added to lock: ${listIds(addedIds)}`)
