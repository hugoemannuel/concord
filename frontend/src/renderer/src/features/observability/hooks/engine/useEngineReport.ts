import { useCallback, useEffect, useState } from 'react'
import { fetchEngineReport, type EngineReport } from '../../api/engine/engineReport'
import { stateForKey } from '../../lib/stateForKey'
import { failedState } from '../useLiveReport'

export type EngineReportState =
  | { status: 'loading' }
  | { status: 'forbidden' }
  | { status: 'error' }
  | { status: 'ready'; report: EngineReport }

const LOADING: EngineReportState = { status: 'loading' }

/** Os motores da live nos últimos `days` dias; 403 = não é dev. */
export function useEngineReport(days: number): { state: EngineReportState; reload: () => void } {
  const [entry, setEntry] = useState<{ key: string; state: EngineReportState } | null>(null)
  const [version, setVersion] = useState(0)
  const key = `${days}/${version}`
  useEffect(() => {
    let cancelled = false
    const settle = (state: EngineReportState): void => {
      if (!cancelled) setEntry({ key, state })
    }
    fetchEngineReport(days)
      .then((report) => settle({ status: 'ready', report }))
      .catch((err: unknown) => settle(failedState(err)))
    return () => {
      cancelled = true
    }
  }, [days, key])
  const reload = useCallback(() => setVersion((v) => v + 1), [])
  return { state: stateForKey(entry, key, LOADING), reload }
}
