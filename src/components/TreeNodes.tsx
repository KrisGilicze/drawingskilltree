import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import { useProgress } from '../progress-context.ts'
import { tree } from '../tree/data.ts'
import type { Status } from '../tree/progress.ts'

export type BranchFlowNode = Node<{ branchId: string }, 'branch'>
export type LevelFlowNode = Node<{ levelId: string }, 'level'>

const STATUS_ICON: Record<Status, string> = {
  locked: '🔒',
  unlocked: '○',
  completed: '✓',
}

/** Edges run upwards: in at the bottom, out at the top. */
function Handles() {
  return (
    <>
      <Handle type="target" position={Position.Bottom} isConnectable={false} />
      <Handle type="source" position={Position.Top} isConnectable={false} />
    </>
  )
}

export function BranchCard({ data }: NodeProps<BranchFlowNode>) {
  const { state } = useProgress()
  const branch = tree.branches.find((b) => b.id === data.branchId)!
  const { status, completedLevels } = state.branches[branch.id]
  const missing = branch.requires.filter((id) => state.branches[id].status !== 'completed')

  return (
    <div className={`card branch-card status-${status}`}>
      <Handles />
      <div className="branch-title">
        <span className="status-icon">{STATUS_ICON[status]}</span>
        {branch.name}
      </div>
      <div className="branch-meta">
        {status === 'locked'
          ? `Benötigt: ${missing.map((id) => tree.branches.find((b) => b.id === id)!.name).join(', ')}`
          : `${completedLevels} / ${branch.levelIds.length} Level`}
      </div>
    </div>
  )
}

export function LevelCard({ data }: NodeProps<LevelFlowNode>) {
  const { state, toggle, selectedNodeId, select } = useProgress()
  const level = tree.levels[data.levelId]
  const levelStatus = state.levels[level.id]

  return (
    <div className={`card level-card status-${levelStatus}`}>
      <Handles />
      <div className="level-header">
        <span className="status-icon">{STATUS_ICON[levelStatus]}</span>
        <span className="level-name">{level.name}</span>
        <span className="level-index">Level {level.index + 1}</span>
      </div>
      <ul className="skill-list">
        {level.nodeIds.map((nodeId) => {
          const status = state.nodes[nodeId]
          return (
            <li
              key={nodeId}
              className={`skill-row status-${status} ${selectedNodeId === nodeId ? 'selected' : ''}`}
              onClick={() => select(nodeId)}
            >
              <button
                type="button"
                className="skill-check nodrag"
                disabled={status === 'locked'}
                aria-label={status === 'completed' ? 'Zurücknehmen' : 'Abhaken'}
                aria-pressed={status === 'completed'}
                onClick={(e) => {
                  e.stopPropagation()
                  toggle(nodeId)
                }}
              >
                {status === 'completed' ? '✓' : ''}
              </button>
              <span className="skill-name" title={tree.nodes[nodeId].name}>
                {tree.nodes[nodeId].name}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
