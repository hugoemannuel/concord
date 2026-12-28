import { useMemo, useState, type ReactNode } from 'react'
import { useLoad } from '../../../team/hooks/useLoad'
import { fetchLiveReport, type LiveReport } from '../../api/observability'
import { LiveReportContext } from '../../hooks/liveReportContext'

const load = (days: string): Promise<LiveReport> => fetchLiveReport(Number(days))

/** Guarda o relatório das lives para as abas do painel (ver useSharedLiveReport). */
export function LiveReportProvider({ children }: { children: ReactNode }) {
  const [days, setDays] = useState<number | null>(null)
  const { state, busy, reload } = useLoad(load, days === null ? null : String(days))
  const value = useMemo(() => ({ report: { state, busy, reload }, request: setDays }), [state, busy, reload])
  return <LiveReportContext.Provider value={value}>{children}</LiveReportContext.Provider>
}
