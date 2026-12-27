import { useCallback, useEffect, useState } from 'react'
import {
  fetchEndpointsOverview,
  fetchRenderOverview,
  type ApmRange,
  type EndpointsOverview,
  type RenderOverview
} from '../api/apm'

export type ApmMode = 'api' | 'render'

export type OverviewState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ok'; mode: 'api'; data: EndpointsOverview }
  | { status: 'ok'; mode: 'render'; data: RenderOverview }

export function useApmOverview(
  mode: ApmMode,
  range: ApmRange
): { state: OverviewState; reload: () => void } {
  const [state, setState] = useState<OverviewState>({ status: 'loading' })
  const [tick, setTick] = useState(0)

  const reload = useCallback(() => setTick((n) => n + 1), [])

  useEffect(() => {
    let alive = true
    setState({ status: 'loading' })
    const promise =
      mode === 'api'
        ? fetchEndpointsOverview(range).then((data) => ({ status: 'ok' as const, mode: 'api' as const, data }))
        : fetchRenderOverview(range).then((data) => ({ status: 'ok' as const, mode: 'render' as const, data }))

    promise
      .then((next) => {
        if (alive) setState(next)
      })
      .catch(() => {
        if (alive) setState({ status: 'error' })
      })

    return () => {
      alive = false
    }
  }, [mode, range, tick])

  return { state, reload }
}
