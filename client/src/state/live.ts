import { createContext, useContext } from 'react'
import type { Telemetry } from '../data/telemetry'

export const LiveContext = createContext<Telemetry | null>(null)

/** The latest telemetry sample; re-renders on every sample (every 5 s). */
export function useLive(): Telemetry {
  const v = useContext(LiveContext)
  if (!v) throw new Error('useLive must be used inside <LiveProvider>')
  return v
}
