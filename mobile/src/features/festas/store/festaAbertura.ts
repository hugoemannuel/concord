import { markFestaSeen } from '../api/festas'
import type { Festa, Next } from '../lib/agenda'
import { useFestasStore } from './festasStore'

/** O que pode segurar a festa agora. */
export interface Obstacles {
  /** A janela não está em foco: ninguém veria. */
  background: boolean
  /** Uma chamada está tocando. */
  ringing: boolean
  /** O app não pode ser usado até atualizar. */
  mustUpdate: boolean
  typing: boolean
}

/** O servidor não respondeu na hora de marcar: tenta de novo em seguida. */
export const RETRY_MS = 15_000

/**
 * Dá para abrir a festa agora? A pessoa precisa estar olhando para o app, sem
 * chamada tocando nem atualização obrigatória, e sem estar no meio de uma
 * mensagem. A virada do ano tem hora: na contagem, não espera a digitação.
 */
export function canOpen(next: Next, o: Obstacles): boolean {
  if (next?.kind !== 'now' || o.background || o.ringing || o.mustUpdate) return false
  return next.countdown > 0 || !o.typing
}

/** Marca a festa como vista e, se foi a primeira vez da conta, abre. */
async function open(festa: Festa): Promise<void> {
  const first = await markFestaSeen(festa.id)
  const store = useFestasStore.getState()
  store.markSeen(festa.id)
  // A resposta levou um tempo: a contagem é a de agora.
  if (first)
    store.play({
      festa,
      countdown: Math.max(0, (festa.startsAt - Date.now() - store.offset) / 1000)
    })
}

/**
 * Abre a festa se está na hora e nada a segura; senão marca para olhar de novo
 * (`look`). Quem decide se é a primeira vez é o servidor: dois aparelhos ao
 * mesmo tempo não mostram os dois. Devolve o "desmarcar".
 */
export function openWhenDue(next: Next, obstacles: Obstacles, look: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  let live = true
  if (next?.kind === 'wait') timer = setTimeout(look, next.ms)
  else if (next && canOpen(next, obstacles)) {
    open(next.festa).catch(() => {
      if (live) timer = setTimeout(look, RETRY_MS)
    })
  }
  return () => {
    live = false
    clearTimeout(timer)
  }
}
