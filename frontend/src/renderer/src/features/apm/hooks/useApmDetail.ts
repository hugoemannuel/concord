import { useEffect, useState } from 'react'
import {
  fetchEndpointDetail,
  fetchRenderDetail,
  type ApmRange,
  type EndpointDetail,
  type RenderDetail
} from '../api/apm'

export type ApmSelection =
  | { mode: 'api'; route: string; kind: string }
  | { mode: 'render'; screen: string }

export type DetailState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ok'; mode: 'api'; data: EndpointDetail }
  | { status: 'ok'; mode: 'render'; data: RenderDetail }

export function useApmDetail(selection: ApmSelection | null, range: ApmRange): DetailState {
  const [state, setState] = useState<DetailState>({ status: 'loading' })

  useEffect(() => {
    if (!selection) return
    let alive = true
    setState({ status: 'loading' })

    const promise =
      selection.mode === 'api'
        ? fetchEndpointDetail(selection.route, selection.kind, range).then((data) => ({
            status: 'ok' as const,
            mode: 'api' as const,
            data
          }))
        : fetchRenderDetail(selection.screen, range).then((data) => ({
            status: 'ok' as const,
            mode: 'render' as const,
            data
          }))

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
  }, [selection, range])

  return state
}
