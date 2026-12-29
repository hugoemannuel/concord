// O envio cuja resposta não chegou ao celular: o servidor segue mandando mesmo assim, e
// dizer "não foi possível enviar" faria alguém mandar tudo de novo. Puro (as buscas vêm de fora).
import { ApiError } from '../../../../shared/api/client'
import type { ComunicadoResult, ComunicadosOverview } from '../../api/envios/comunicados'

/** Quantas buscas seguidas podem falhar antes de desistir de acompanhar. */
export const MAX_MISSES = 10
export const FOLLOW_EVERY_MS = 2000

/** Nem recusa nem resultado: o pedido esgotou o tempo ou a rede caiu no meio. */
export const lostAnswer = (err: unknown): boolean => !(err instanceof ApiError) || err.status === 0

/** `result`: terminou. `none`: o servidor nem começou. `unknown`: não dá para saber agora. */
export type Followed = { kind: 'result'; result: ComunicadoResult } | { kind: 'none' } | { kind: 'unknown' }

/** O que uma leitura do painel diz do envio; null = ainda está mandando. */
function reading(overview: ComunicadosOverview, text: string, known: ReadonlySet<string>): Followed | null {
  const row = overview.history.find((e) => !known.has(e.id) && e.text === text.trim())
  if (row?.finished_at) return { kind: 'result', result: { sent: row.sent, failed: row.failed } }
  if (overview.sending && !overview.sending.test) return null
  // Começou e não terminou, sem envio em andamento: o servidor parou no meio (o histórico diz).
  return { kind: row ? 'unknown' : 'none' }
}

interface FollowDeps {
  load: () => Promise<ComunicadosOverview>
  wait: (ms: number) => Promise<void>
}

/** Acompanha até o fim o envio de `text`; `known` são os envios que já existiam antes dele. */
export async function followSend(text: string, known: ReadonlySet<string>, { load, wait }: FollowDeps): Promise<Followed> {
  let misses = 0
  while (misses < MAX_MISSES) {
    const overview = await load().catch(() => null)
    misses = overview ? 0 : misses + 1
    const found = overview && reading(overview, text, known)
    if (found) return found
    await wait(FOLLOW_EVERY_MS)
  }
  return { kind: 'unknown' }
}
