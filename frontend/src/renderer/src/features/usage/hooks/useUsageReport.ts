import { useCallback, useEffect, useState } from 'react'
import { failedState } from '../../observability/hooks/useLiveReport'
import { stateForKey } from '../../observability/lib/stateForKey'
import { fetchUsageReport, type UsageReportData } from '../api/usageReport'

export type UsageReportState =
  | { status: 'loading' }
  | { status: 'forbidden' }
  | { status: 'error' }
  | { status: 'ready'; report: UsageReportData }

const LOADING: UsageReportState = { status: 'loading' }

/** O uso nos últimos `days` dias fechados; 403 = não é dev. */
export function useUsageReport(days: number): { state: UsageReportState; reload: () => void } {
  const [entry, setEntry] = useState<{ key: string; state: UsageReportState } | null>(null)
  const [version, setVersion] = useState(0)
  const key = `${days}:${version}`
  useEffect(() => {
    let cancelled = false
    const done = (state: UsageReportState): void => {
      if (!cancelled) setEntry({ key, state })
    }
    fetchUsageReport(days)
      .then((report) => done({ status: 'ready', report }))
      .catch((err: unknown) => done(failedState(err)))
    return () => {
      cancelled = true
    }
  }, [days, key])
  const reload = useCallback(() => setVersion((v) => v + 1), [])
  return { state: stateForKey(entry, key, LOADING), reload }
}
