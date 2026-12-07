import { Background, Controls, ReactFlow, type Edge, type NodeTypes } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useMemo } from 'react'
import { useProgress } from '../progress-context.ts'
import { tree } from '../tree/data.ts'
import { COLUMN_WIDTH, layoutTree } from '../tree/layout.ts'
import { BranchCard, LevelCard, type BranchFlowNode, type LevelFlowNode } from './TreeNodes.tsx'

const nodeTypes: NodeTypes = { branch: BranchCard, level: LevelCard }
const CARD_WIDTH = COLUMN_WIDTH - 40
// Nodes are neither draggable nor selectable, which makes React Flow ignore
// pointer events on them; the cards still need clicks.
const NODE_STYLE = { width: CARD_WIDTH, pointerEvents: 'all' } as const

// The tree never changes at runtime, so layout and nodes are computed once.
const layout = layoutTree(tree)

const nodes: (BranchFlowNode | LevelFlowNode)[] = [
  ...tree.branches.map(
    (b): BranchFlowNode => ({
      id: b.id,
      type: 'branch',
      position: { x: layout.branches[b.id].x, y: layout.branches[b.id].y },
      data: { branchId: b.id },
      style: NODE_STYLE,
    }),
  ),
  ...Object.values(tree.levels).map(
    (l): LevelFlowNode => ({
      id: l.id,
      type: 'level',
      position: { x: layout.levels[l.id].x, y: layout.levels[l.id].y },
      data: { levelId: l.id },
      style: NODE_STYLE,
    }),
  ),
]

// Start zoomed in on the roots of the tree (it grows upwards from there).
const initialView = tree.branches
  .filter((b) => b.requires.length === 0)
  .flatMap((b) => [{ id: b.id }, { id: b.levelIds[0] }])

export function SkillTreeView() {
  const { state, select } = useProgress()

  // Edges are styled by whether the element they lead to is unlocked.
  const edges = useMemo<Edge[]>(
    () =>
      layout.edges.map((e) => {
        const targetStatus = state.levels[e.target] ?? state.branches[e.target].status
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          type: 'smoothstep',
          className: `edge-${e.kind} edge-${targetStatus}`,
          animated: e.kind === 'branch' && targetStatus !== 'locked',
        }
      }),
    [state],
  )

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable={false}
      onPaneClick={() => select(null)}
      fitView
      fitViewOptions={{ nodes: initialView, padding: 0.4, maxZoom: 1 }}
      minZoom={0.2}
      maxZoom={1.5}
    >
      <Background />
      <Controls showInteractive={false} />
    </ReactFlow>
  )
}
