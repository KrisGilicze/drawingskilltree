import { describe, expect, test } from 'vitest'
import { COLUMN_WIDTH, layoutTree } from './layout.ts'
import type { CompiledTree } from './types.ts'

const level = (id: string, branchId: string, index: number) => ({
  id,
  name: id,
  branchId,
  index,
  nodeIds: [`${id}.n`],
})
const node = (levelId: string, branchId: string) => ({
  id: `${levelId}.n`,
  name: 'n',
  branchId,
  levelId,
})

const tree: CompiledTree = {
  version: 1,
  branches: [
    { id: 'c', name: 'C', requires: ['a', 'b'], levelIds: ['c.1'] },
    { id: 'a', name: 'A', requires: [], levelIds: ['a.1', 'a.2'] },
    { id: 'b', name: 'B', requires: [], levelIds: ['b.1'] },
    { id: 'd', name: 'D', requires: ['a'], levelIds: ['d.1'] },
  ],
  levels: Object.fromEntries(
    [level('a.1', 'a', 0), level('a.2', 'a', 1), level('b.1', 'b', 0), level('c.1', 'c', 0), level('d.1', 'd', 0)].map(
      (l) => [l.id, l],
    ),
  ),
  nodes: Object.fromEntries(
    [node('a.1', 'a'), node('a.2', 'a'), node('b.1', 'b'), node('c.1', 'c'), node('d.1', 'd')].map((n) => [n.id, n]),
  ),
}

describe('layoutTree', () => {
  const layout = layoutTree(tree)

  test('ground branches sit side by side in file order', () => {
    expect(layout.branches.a.x).toBe(0)
    expect(layout.branches.b.x).toBe(COLUMN_WIDTH)
    expect(layout.branches.a.y).toBe(layout.branches.b.y)
  })

  test('levels stack upwards above their branch card', () => {
    expect(layout.levels['a.1'].y).toBeLessThan(layout.branches.a.y)
    expect(layout.levels['a.2'].y).toBeLessThan(layout.levels['a.1'].y)
  })

  test('a dependent branch starts above all required branches', () => {
    const cBottom = layout.branches.c.y + layout.branches.c.height
    expect(cBottom).toBeLessThan(layout.levels['a.2'].y)
    expect(cBottom).toBeLessThan(layout.levels['b.1'].y)
  })

  test('dependent columns never overlap', () => {
    // c (centered over a and b) and d (over a) start at the same height
    expect(Math.abs(layout.branches.c.x - layout.branches.d.x)).toBeGreaterThanOrEqual(COLUMN_WIDTH)
  })

  test('creates level and requirement edges', () => {
    expect(layout.edges).toEqual(
      expect.arrayContaining([
        { id: 'a->a.1', source: 'a', target: 'a.1', kind: 'level' },
        { id: 'a.1->a.2', source: 'a.1', target: 'a.2', kind: 'level' },
        { id: 'a.2->c', source: 'a.2', target: 'c', kind: 'branch' },
        { id: 'b.1->c', source: 'b.1', target: 'c', kind: 'branch' },
      ]),
    )
  })
})
