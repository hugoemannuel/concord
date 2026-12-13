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
    let finished = false // respostas lentas podem se acumular: termina uma vez só
    const timer = setInterval(() => {
      getPurgeProgress()
        .then((p) => {
          if (finished) return
          if (p.remaining > 0) return apply(p)
          finished = true
          clearInterval(timer)
          done.current(biggest.current)
        })
        .catch(() => {}) // falha de rede: a próxima volta tenta de novo
    }, POLL_MS)
    return () => {
      finished = true
      clearInterval(timer)
    }
  }, [view, apply])

  /** Já tinha uma limpeza rodando (outro aparelho): mostra o progresso dela na hora. */
  const joinRunning = useCallback(async (): Promise<PurgeFailure> => {
    const p = await getPurgeProgress().catch(() => ({ remaining: 0 }))
    if (p.remaining === 0) return { kind: 'empty' } // já acabou: só refaz a contagem
    apply(p)
    setView('progress')
    return { kind: 'running' }
  }, [apply])

  const start = useCallback(
    async (scope: PurgeScope, password: string): Promise<PurgeFailure | null> => {
      try {
        const total = await startPurge(scope, password)
        apply({ remaining: total, total })
        setView('progress')
        return null
      } catch (err) {
        const failure = purgeFailure(err)
        return failure.kind === 'running' ? joinRunning() : failure
      }
    },
    [apply, joinRunning]
  )

  return { view, progress, start }
}
