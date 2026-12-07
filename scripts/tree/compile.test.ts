import { describe, expect, test } from 'vitest'
import type { IdLock } from '../../src/tree/types.ts'
import { EMPTY_LOCK, compileTree, parseLock, serializeLock } from './compile.ts'

const VALID = `
version: 1
branches:
  - id: line
    name: Linien
    description: Saubere Linien
    levels:
      - id: line.basics
        name: Fundamentals
        nodes:
          - id: line.basics.ghosting
            name: Ghosting
            description: 50 Linien
          - id: line.basics.ellipses
            name: Ellipsen
      - id: line.advanced
        name: Fortgeschritten
        nodes:
          - id: line.advanced.confident
            name: Selbstbewusste Linien
  - id: perspective
    name: Perspektive
    requires: [line]
    levels:
      - id: perspective.basics
        name: Fundamentals
        nodes:
          - id: perspective.basics.one-point
            name: 1-Punkt-Perspektive
`

function compileOk(yaml: string, lock: IdLock = EMPTY_LOCK) {
  const result = compileTree(yaml, lock)
  if (!result.ok) throw new Error(`expected success, got:\n${result.errors.join('\n')}`)
  return result
}

function compileErrors(yaml: string, lock: IdLock = EMPTY_LOCK): string[] {
  const result = compileTree(yaml, lock)
  if (result.ok) throw new Error('expected compile errors')
  return result.errors
}

describe('compileTree – output', () => {
  test('builds a normalized tree in source order', () => {
    const { tree } = compileOk(VALID)

    expect(tree.branches.map((b) => b.id)).toEqual(['line', 'perspective'])
    expect(tree.branches[0]).toEqual({
      id: 'line',
      name: 'Linien',
      description: 'Saubere Linien',
      requires: [],
      levelIds: ['line.basics', 'line.advanced'],
    })
    expect(tree.branches[1].requires).toEqual(['line'])

    expect(tree.levels['line.advanced']).toEqual({
      id: 'line.advanced',
      name: 'Fortgeschritten',
      branchId: 'line',
      index: 1,
      nodeIds: ['line.advanced.confident'],
    })

    expect(tree.nodes['line.basics.ghosting']).toEqual({
      id: 'line.basics.ghosting',
      name: 'Ghosting',
      description: '50 Linien',
      branchId: 'line',
      levelId: 'line.basics',
    })
  })

  test('omits missing descriptions instead of writing undefined', () => {
    const { tree } = compileOk(VALID)
    expect('description' in tree.nodes['line.basics.ellipses']).toBe(false)
  })

  test('on first build, every id is new and lands in the lock', () => {
    const { lock, addedIds } = compileOk(VALID)
    expect(addedIds).toHaveLength(9)
    expect(lock.ids['line']).toBe('branch')
    expect(lock.ids['line.basics']).toBe('level')
    expect(lock.ids['line.basics.ghosting']).toBe('node')
  })
})

describe('compileTree – schema errors', () => {
  test('reports YAML syntax errors', () => {
    expect(compileErrors('version: 1\nbranches: [')[0]).toMatch(/^YAML:/)
  })

  test('requires the version field', () => {
    const errors = compileErrors(VALID.replace('version: 1', 'version: 2'))
    expect(errors[0]).toMatch(/^version:/)
  })

  test('rejects invalid ids with a readable path', () => {
    const errors = compileErrors(VALID.replace('id: line.basics.ellipses', 'id: Line Ellipses'))
    expect(errors).toEqual([
      expect.stringMatching(/^branches\[0\]\.levels\[0\]\.nodes\[1\]\.id: must be lowercase/),
    ])
  })

  test('rejects unknown keys (catches typos like "require")', () => {
    const errors = compileErrors(VALID.replace('requires: [line]', 'require: [line]'))
    expect(errors[0]).toMatch(/^branches\[1\]/)
  })

  test('rejects empty levels', () => {
    const yaml = `
version: 1
branches:
  - id: a
    name: A
    levels:
      - id: a.1
        name: L1
        nodes: []
`
    expect(compileErrors(yaml)[0]).toMatch(/at least one node/)
  })
})

describe('compileTree – semantic errors', () => {
  test('rejects duplicate ids across kinds', () => {
    const errors = compileErrors(VALID.replace('id: line.advanced.confident', 'id: line.basics'))
    expect(errors).toEqual(['Duplicate id "line.basics" (used by a level and a node)'])
  })

  test('rejects requires on unknown branches and on itself', () => {
    const errors = compileErrors(VALID.replace('requires: [line]', 'requires: [nope, perspective]'))
    expect(errors).toEqual([
      'Branch "perspective" requires unknown branch "nope"',
      'Branch "perspective" requires itself',
    ])
  })

  test('detects requirement cycles', () => {
    const yaml = `
version: 1
branches:
  - id: a
    name: A
    requires: [c]
    levels: [{ id: a.1, name: L, nodes: [{ id: a.1.x, name: X }] }]
  - id: b
    name: B
    requires: [a]
    levels: [{ id: b.1, name: L, nodes: [{ id: b.1.x, name: X }] }]
  - id: c
    name: C
    requires: [b]
    levels: [{ id: c.1, name: L, nodes: [{ id: c.1.x, name: X }] }]
`
    expect(compileErrors(yaml)).toEqual(['Branch requirements form a cycle: a → c → b → a'])
  })
})

describe('compileTree – backwards compatibility via lock', () => {
  const lock = compileOk(VALID).lock

  test('an unchanged tree adds nothing to the lock', () => {
    const result = compileOk(VALID, lock)
    expect(result.addedIds).toEqual([])
    expect(result.lock).toEqual(lock)
  })

  test('adding a branch is fine and only adds the new ids', () => {
    const extended =
      VALID +
      `
  - id: color
    name: Farbe
    levels:
      - id: color.basics
        name: Fundamentals
        nodes:
          - id: color.basics.wheel
            name: Farbkreis
`
    const result = compileOk(extended, lock)
    expect(result.addedIds).toEqual(['color', 'color.basics', 'color.basics.wheel'])
  })

  test('renaming is fine as long as the id stays', () => {
    const result = compileOk(VALID.replace('name: Ghosting', 'name: Ghosting-Linien'), lock)
    expect(result.tree.nodes['line.basics.ghosting'].name).toBe('Ghosting-Linien')
  })

  test('removing a published id fails …', () => {
    const removed = VALID.replace(/ {10}- id: line\.basics\.ellipses\n {12}name: Ellipsen\n/, '')
    const errors = compileErrors(removed, lock)
    expect(errors).toEqual([expect.stringContaining('The node "line.basics.ellipses" was removed')])
  })

  test('… unless it is listed under retired, and the lock keeps it', () => {
    const removed =
      VALID.replace(/ {10}- id: line\.basics\.ellipses\n {12}name: Ellipsen\n/, '') +
      'retired: [line.basics.ellipses]\n'
    const result = compileOk(removed, lock)
    expect(result.tree.nodes['line.basics.ellipses']).toBeUndefined()
    expect(result.lock.ids['line.basics.ellipses']).toBe('node')
  })

  test('retired ids cannot be reused', () => {
    const errors = compileErrors(VALID + 'retired: [line.basics.ellipses]\n', lock)
    expect(errors).toEqual([expect.stringContaining('"line.basics.ellipses" is listed under "retired"')])
  })

  test('an id cannot change its kind', () => {
    const lockWithLevel: IdLock = { version: 1, ids: { ...lock.ids, 'line.basics.ghosting': 'level' } }
    const errors = compileErrors(VALID, lockWithLevel)
    expect(errors).toEqual([expect.stringContaining('used to be a level and is now a node')])
  })
})

describe('lock serialization', () => {
  test('round-trips with sorted ids', () => {
    const lock: IdLock = { version: 1, ids: { b: 'branch', a: 'node' } }
    const text = serializeLock(lock)
    expect(Object.keys(JSON.parse(text).ids)).toEqual(['a', 'b'])
    expect(parseLock(text)).toEqual(lock)
  })

  test('rejects a malformed lock', () => {
    expect(() => parseLock('{"version":1,"ids":{"a":"leaf"}}')).toThrow()
  })
})
