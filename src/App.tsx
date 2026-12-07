import { useCallback, useMemo, useState } from 'react'
import { DetailsPanel } from './components/DetailsPanel.tsx'
import { SkillTreeView } from './components/SkillTreeView.tsx'
import { ProgressContext, type ProgressContextValue } from './progress-context.ts'
import { tree } from './tree/data.ts'
import { canToggle, computeTreeState } from './tree/progress.ts'

const totalSkills = Object.keys(tree.nodes).length

export default function App() {
  // MVP: progress lives only in memory and resets on reload.
  const [completed, setCompleted] = useState<ReadonlySet<string>>(new Set())
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)

  const state = useMemo(() => computeTreeState(tree, completed), [completed])

  const toggle = useCallback(
    (nodeId: string) => {
      if (!canToggle(state, nodeId)) return
      setCompleted((prev) => {
        const next = new Set(prev)
        if (next.has(nodeId)) next.delete(nodeId)
        else next.add(nodeId)
        return next
      })
    },
    [state],
  )

  const value = useMemo<ProgressContextValue>(
    () => ({ state, toggle, selectedNodeId, select: setSelectedNodeId }),
    [state, toggle, selectedNodeId],
  )

  const doneSkills = Object.values(state.nodes).filter((s) => s === 'completed').length

  return (
    <ProgressContext value={value}>
      <div className="app">
        <header className="app-header">
          <h1>Drawing Skill Tree</h1>
          <span className="progress-summary">
            {doneSkills} / {totalSkills} Skills
          </span>
          <button
            type="button"
            onClick={() => {
              setCompleted(new Set())
              setSelectedNodeId(null)
            }}
            disabled={completed.size === 0}
          >
            Zurücksetzen
          </button>
          <span className="hint">Fortschritt wird noch nicht gespeichert.</span>
        </header>
        <main className="tree-area">
          <SkillTreeView />
          <DetailsPanel />
        </main>
      </div>
    </ProgressContext>
  )
}
