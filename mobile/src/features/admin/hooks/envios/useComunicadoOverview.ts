// Porte do desktop (frontend/src/renderer/src/features/admin/hooks/envios/useComunicadoOverview.ts).
import { useEffect, useState } from 'react'
import { useLoad, type LoadState } from '../../../team/hooks/useLoad'
import { fetchComunicadoProgress, fetchComunicados, type ComunicadoProgress, type ComunicadosOverview } from '../../api/envios/comunicados'

/** De quanto em quanto tempo a aba confere o andamento de um envio. */
export const PROGRESS_POLL_MS = 1000

export interface ComunicadoOverviewState {
  state: LoadState<ComunicadosOverview>
  /** null enquanto não carregou. */
  overview: ComunicadosOverview | null
  /** O envio em andamento (deste ou de outra pessoa do time), ou null. */
  progress: ComunicadoProgress | null
  busy: boolean
  reload: () => void
}

/** Número de contas, histórico e o andamento do envio em curso; `sending` = o próprio envio está rodando. */
export function useComunicadoOverview(sending: boolean): ComunicadoOverviewState {
  const { state, busy, reload } = useLoad(fetchComunicados, 'comunicados')
  const overview = state.status === 'ready' ? state.data : null
  const [progress, setProgress] = useState<ComunicadoProgress | null>(null)
  useEffect(() => setProgress(overview?.sending ?? null), [overview])

  const active = sending || progress !== null
  useEffect(() => {
    if (!active) return
    const timer = setInterval(() => {
      fetchComunicadoProgress().then(
        (p) => {
          setProgress(p)
          // Acabou: o histórico ganhou uma linha.
          if (!p && !sending) reload()
        },
        () => {}
      )
    }, PROGRESS_POLL_MS)
    return () => clearInterval(timer)
  }, [active, sending, reload])

  return { state, overview, progress, busy, reload }
}
