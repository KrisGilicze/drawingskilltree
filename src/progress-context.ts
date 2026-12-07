import { createContext, useContext } from 'react'
import type { TreeState } from './tree/progress.ts'

export interface ProgressContextValue {
  state: TreeState
  toggle: (nodeId: string) => void
  selectedNodeId: string | null
  select: (nodeId: string | null) => void
}

export const ProgressContext = createContext<ProgressContextValue | null>(null)

export function useProgress(): ProgressContextValue {
  const value = useContext(ProgressContext)
  if (!value) throw new Error('useProgress must be used inside <ProgressContext>')
  return value
}
