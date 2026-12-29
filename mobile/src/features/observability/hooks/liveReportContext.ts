import { createContext, useContext, useEffect } from 'react'
import type { useLoad } from '../../team/hooks/useLoad'
import type { LiveReport } from '../api/observability'

/** Um pedido e o estado dele (o que o useLoad devolve). */
export type Loaded<T> = ReturnType<typeof useLoad<T>>

export interface SharedLiveReport {
  report: Loaded<LiveReport>
  /** Pede o relatório do período; só busca quando alguma aba pede. */
  request: (days: number) => void
}

export const LiveReportContext = createContext<SharedLiveReport | null>(null)

/** O relatório das lives (GET /obs/lives): um pedido só para as abas que o usam, e trocar de aba não o repete. */
export function useSharedLiveReport(days: number): Loaded<LiveReport> {
  const shared = useContext(LiveReportContext)
  if (!shared) throw new Error('useSharedLiveReport fora do LiveReportProvider')
  const { request, report } = shared
  useEffect(() => request(days), [request, days])
  return report
}
