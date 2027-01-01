import { useMemo, useState } from 'react'
import type { AppFilter } from '../api/observability'
import { useLiveReport } from '../hooks/useLiveReport'
import { LiveReportContext } from '../hooks/useSharedLiveReport'

/** Guarda o relatório das lives (e o filtro por app) para as abas do painel (ver useSharedLiveReport). */
export function LiveReportProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [days, setDays] = useState<number | null>(null)
  const [filter, setFilter] = useState<AppFilter>({ target: '', version: '' })
  const { state, reload } = useLiveReport(days, filter)
  const value = useMemo(
    () => ({ days, state, reload, request: setDays, filter, setFilter }),
    [days, state, reload, filter]
  )
  return <LiveReportContext.Provider value={value}>{children}</LiveReportContext.Provider>
}
