import { useProgress } from '../progress-context.ts'
import { tree } from '../tree/data.ts'

const STATUS_TEXT = {
  locked: 'Gesperrt',
  unlocked: 'Offen',
  completed: 'Abgeschlossen',
} as const

export function DetailsPanel() {
  const { state, toggle, selectedNodeId, select } = useProgress()
  if (!selectedNodeId) return null

  const node = tree.nodes[selectedNodeId]
  const level = tree.levels[node.levelId]
  const branch = tree.branches.find((b) => b.id === node.branchId)!
  const status = state.nodes[node.id]

  return (
    <aside className="details-panel">
      <button type="button" className="close" aria-label="Schließen" onClick={() => select(null)}>
        ×
      </button>
      <div className="details-path">
        {branch.name} › {level.name}
      </div>
      <h2>{node.name}</h2>
      {node.description && <p>{node.description}</p>}
      <div className={`details-status status-${status}`}>{STATUS_TEXT[status]}</div>
      {status === 'locked' ? (
        <p className="hint">
          {state.branches[branch.id].status === 'locked'
            ? 'Dieser Ast ist noch gesperrt.'
            : 'Schließe zuerst das Level darunter ab.'}
        </p>
      ) : (
        <button type="button" className="primary" onClick={() => toggle(node.id)}>
          {status === 'completed' ? 'Zurücknehmen' : 'Abhaken'}
        </button>
      )}
    </aside>
  )
}
