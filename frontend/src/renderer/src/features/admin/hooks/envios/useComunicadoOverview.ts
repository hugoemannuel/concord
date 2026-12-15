import { useCallback, useEffect, useState } from 'react'
import { errorMessage } from '../../../../shared/lib/errorMessage'
import { showToast } from '../../../../shared/store/toastStore'
import {
  fetchComunicadoProgress,
  fetchComunicados,
  type ComunicadoProgress,
  type ComunicadosOverview
} from '../../api/envios/comunicados'

/** De quanto em quanto tempo a aba confere o andamento de um envio. */
export const PROGRESS_POLL_MS = 1000

export interface ComunicadoOverviewState {
  /** null enquanto carrega. */
  overview: ComunicadosOverview | null
  /** O envio em andamento (deste ou de outra pessoa do time), ou null. */
  progress: ComunicadoProgress | null
  reload(): Promise<void>
  /** Liga a consulta do andamento enquanto o próprio envio roda. */
  watch(on: boolean): void
}

/** Número de contas, histórico e o andamento do envio em curso. */
export function useComunicadoOverview(): ComunicadoOverviewState {
  const [overview, setOverview] = useState<ComunicadosOverview | null>(null)
  const [progress, setProgress] = useState<ComunicadoProgress | null>(null)
  const [watching, setWatching] = useState(false)

  const reload = useCallback(async () => {
    try {
      const o = await fetchComunicados()
      setOverview(o)
      setProgress(o.sending)
    } catch (err) {
      showToast.error(errorMessage(err, 'Não foi possível carregar os comunicados.'))
    }
  }, [])
  useEffect(() => void reload(), [reload])

  const active = watching || progress !== null
  useEffect(() => {
    if (!active) return
    const timer = setInterval(() => {
      fetchComunicadoProgress().then(
        (p) => {
          setProgress(p)
          // O envio de outra pessoa acabou: o histórico ganhou uma linha.
          if (!p && !watching) void reload()
        },
        () => {}
      )
    }, PROGRESS_POLL_MS)
    return () => clearInterval(timer)
  }, [active, watching, reload])

  return { overview, progress, reload, watch: setWatching }
}
