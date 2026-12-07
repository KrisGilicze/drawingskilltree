import { describe, expect, test } from 'vitest'
import { canToggle, computeTreeState } from './progress.ts'
import type { CompiledTree } from './types.ts'

/**
 * a: a.1 (a.1.x, a.1.y) → a.2 (a.2.x)      no requirements
 * b: b.1 (b.1.x)                           no requirements
 * c: c.1 (c.1.x)                           requires a and b (declared before them on purpose)
 */
const tree: CompiledTree = {
  version: 1,
  branches: [
    { id: 'c', name: 'C', requires: ['a', 'b'], levelIds: ['c.1'] },
    { id: 'a', name: 'A', requires: [], levelIds: ['a.1', 'a.2'] },
    { id: 'b', name: 'B', requires: [], levelIds: ['b.1'] },
  ],
  levels: {
    'a.1': { id: 'a.1', name: 'A1', branchId: 'a', index: 0, nodeIds: ['a.1.x', 'a.1.y'] },
    'a.2': { id: 'a.2', name: 'A2', branchId: 'a', index: 1, nodeIds: ['a.2.x'] },
    'b.1': { id: 'b.1', name: 'B1', branchId: 'b', index: 0, nodeIds: ['b.1.x'] },
    'c.1': { id: 'c.1', name: 'C1', branchId: 'c', index: 0, nodeIds: ['c.1.x'] },
  },
  nodes: {
    'a.1.x': { id: 'a.1.x', name: 'x', branchId: 'a', levelId: 'a.1' },
    'a.1.y': { id: 'a.1.y', name: 'y', branchId: 'a', levelId: 'a.1' },
    'a.2.x': { id: 'a.2.x', name: 'x', branchId: 'a', levelId: 'a.2' },
    'b.1.x': { id: 'b.1.x', name: 'x', branchId: 'b', levelId: 'b.1' },
    'c.1.x': { id: 'c.1.x', name: 'x', branchId: 'c', levelId: 'c.1' },
  },
}

const stateOf = (...completed: string[]) => computeTreeState(tree, new Set(completed))

describe('computeTreeState', () => {
  test('initially only the first level of branches without requirements is unlocked', () => {
    const s = stateOf()
    expect(s.branches).toEqual({
      a: { status: 'unlocked', completedLevels: 0 },
      b: { status: 'unlocked', completedLevels: 0 },
      c: { status: 'locked', completedLevels: 0 },
    })
    expect(s.levels).toEqual({ 'a.1': 'unlocked', 'a.2': 'locked', 'b.1': 'unlocked', 'c.1': 'locked' })
    expect(s.nodes['a.1.x']).toBe('unlocked')
    expect(s.nodes['a.2.x']).toBe('locked')
    expect(s.nodes['c.1.x']).toBe('locked')
  })

  test('a level only completes when all of its nodes are ticked off', () => {
    const s = stateOf('a.1.x')
    expect(s.nodes['a.1.x']).toBe('completed')
    expect(s.levels['a.1']).toBe('unlocked')
    expect(s.levels['a.2']).toBe('locked')
  })

  test('completing a level unlocks the next one', () => {
    const s = stateOf('a.1.x', 'a.1.y')
    expect(s.levels['a.1']).toBe('completed')
    expect(s.levels['a.2']).toBe('unlocked')
    expect(s.branches.a).toEqual({ status: 'unlocked', completedLevels: 1 })
  })

  test('a branch unlocks only when all required branches are completed', () => {
    expect(stateOf('a.1.x', 'a.1.y', 'a.2.x').branches.c.status).toBe('locked')

    const s = stateOf('a.1.x', 'a.1.y', 'a.2.x', 'b.1.x')
    expect(s.branches.a.status).toBe('completed')
    expect(s.branches.b.status).toBe('completed')
    expect(s.branches.c.status).toBe('unlocked')
    expect(s.levels['c.1']).toBe('unlocked')
  })

  test('ticks in a locked level have no effect but are not lost', () => {
    // a.2.x is ticked although a.1 is not complete (e.g. after unticking a.1.y)
    const s = stateOf('a.1.x', 'a.2.x')
    expect(s.nodes['a.2.x']).toBe('locked')
    expect(s.levels['a.2']).toBe('locked')
    expect(s.branches.a.completedLevels).toBe(0)

    // ticking a.1.y again restores everything
    expect(stateOf('a.1.x', 'a.1.y', 'a.2.x').branches.a.status).toBe('completed')
  })

  test('unknown ids (e.g. retired nodes) are ignored', () => {
    expect(stateOf('gone.node')).toEqual(stateOf())
  })
})

describe('canToggle', () => {
  test('unlocked and completed nodes can be toggled, locked ones cannot', () => {
    const s = stateOf('a.1.x')
    expect(canToggle(s, 'a.1.x')).toBe(true)
    expect(canToggle(s, 'a.1.y')).toBe(true)
    expect(canToggle(s, 'a.2.x')).toBe(false)
    expect(canToggle(s, 'unknown')).toBe(false)
  })
})
