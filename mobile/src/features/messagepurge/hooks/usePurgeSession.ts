// Cópia do desktop (frontend/src/renderer/src/features/messagepurge/hooks/usePurgeSession.ts): mantenha os dois iguais.
import { useCallback, useEffect, useRef, useState } from 'react'
import { getPurgeProgress, startPurge, type PurgeProgress } from '../api/messagePurge'
import { purgeFailure, type PurgeFailure } from '../lib/purgeErrors'
import { initialView, type PurgeView } from '../lib/purgeForm'
import type { PurgeScope } from '../lib/purgeScope'

const POLL_MS = 3000

export interface PurgeSession {
  view: PurgeView
  progress: PurgeProgress
  /** null = começou; senão, o que deu errado. */
  start: (scope: PurgeScope, password: string) => Promise<PurgeFailure | null>
}

/**
 * Pedido e progresso da limpeza: abre no progresso se já houver uma rodando e,
 * enquanto ela anda, pergunta a cada 3 s quantas faltam. onDone recebe o total.
 */
export function usePurgeSession(onDone: (total: number) => void): PurgeSession {
  const [view, setView] = useState<PurgeView>('loading')
  const [progress, setProgress] = useState<PurgeProgress>({ remaining: 0 })
  const biggest = useRef(0) // sem o total (backend reiniciou), o maior "faltam" visto
  const done = useRef(onDone)
  done.current = onDone

  const apply = useCallback((p: PurgeProgress): void => {
    biggest.current = Math.max(biggest.current, p.total ?? p.remaining)
    setProgress(p)
  }, [])

  useEffect(() => {
    getPurgeProgress()
      .then((p) => {
        apply(p)
        setView(initialView(p))
      })
      .catch(() => setView('form'))
  }, [apply])

  useEffect(() => {
    if (view !== 'progress') return
    const timer = setInterval(() => {
      void getPurgeProgress().then((p) => {
        if (p.remaining === 0) done.current(biggest.current)
        else apply(p)
      })
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [view, apply])

  const start = useCallback(
    async (scope: PurgeScope, password: string): Promise<PurgeFailure | null> => {
      try {
        const total = await startPurge(scope, password)
        apply({ remaining: total, total })
        setView('progress')
        return null
      } catch (err) {
        const failure = purgeFailure(err)
        if (failure.kind === 'running') setView('progress')
        return failure
      }
    },
    [apply]
  )

  return { view, progress, start }
}
