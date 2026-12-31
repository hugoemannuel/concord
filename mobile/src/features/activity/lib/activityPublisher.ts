// Manda uma atividade (o jogo ou a música) pelo WebSocket, no ritmo que o servidor aceita. Sem relógio próprio
// quando não há o que esperar.

/** O servidor aceita uma troca por segundo por tipo e ignora o resto: a troca seguinte espera este tanto. */
export const PUBLISH_GAP_MS = 1_100

export interface PublisherDeps {
  kind: 'game' | 'listening'
  /** O que deve aparecer agora; null = nada. Lido na hora de mandar, para nunca sair coisa velha. */
  build: () => Record<string, unknown> | null
  send: (type: string, payload: Record<string, unknown>) => void
}

export interface ActivityPublisher {
  publish: () => void
  /** Tira o que estiver aparecendo e cancela o que esperava. */
  clear: () => void
}

export function createActivityPublisher({ kind, build, send }: PublisherDeps): ActivityPublisher {
  /** Mandei algo que ainda aparece? Só aí o "limpar" vai. */
  let shown = false
  let sentAt = -Infinity
  let waiting: ReturnType<typeof setTimeout> | null = null

  function cancelWait(): void {
    if (waiting) clearTimeout(waiting)
    waiting = null
  }

  function clear(): void {
    cancelWait()
    if (!shown) return
    shown = false
    send('activity:clear', { kind })
  }

  function publish(): void {
    cancelWait()
    const payload = build()
    if (!payload) return clear()
    const wait = sentAt + PUBLISH_GAP_MS - Date.now()
    if (wait > 0) {
      waiting = setTimeout(publish, wait)
      return
    }
    sentAt = Date.now()
    shown = true
    send('activity:set', payload)
  }

  return { publish, clear }
}
