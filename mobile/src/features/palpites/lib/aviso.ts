// Porte do desktop (frontend/src/renderer/src/features/palpites/lib/aviso.ts): o tempo na tela é o do aviso com botão.
/**
 * O aviso de palpite recém-aberto na call: quem não abriu fica sabendo sem
 * precisar estar com o painel daquela live aberto. Puro.
 */
import type { Palpite } from '../api/palpites'

export const OPENED_ACTION = 'Ver palpite'

export interface OpenedContext {
  /** Os palpites que a pessoa já tem desta call. */
  known: readonly Pick<Palpite, 'id'>[]
  myId: string | undefined
  /** A call em que a pessoa está. */
  callId: string | null
  /** A live com o painel de palpite aberto agora. */
  panelFor: string | null
  /** Nome de quem está na call. */
  nameOf: (id: string) => string
}

/** " na live de Mugis", " na sua live" ou nada, quando quem abriu é quem transmite. */
function liveOf(p: Palpite, ctx: OpenedContext): string {
  if (p.sharer_id === p.opener_id) return ''
  if (p.sharer_id === ctx.myId) return ' na sua live'
  return ` na live de ${ctx.nameOf(p.sharer_id)}`
}

/** Acabou de abrir: aberto, sem ponto nenhum e ainda fora da lista da pessoa. */
function justOpened(p: Palpite, ctx: OpenedContext): boolean {
  return p.status === 'open' && p.total_a + p.total_b === 0 && !ctx.known.some((x) => x.id === p.id)
}

/**
 * O texto do aviso para o palpite que chegou pelo WS; null se não é novidade
 * para a pessoa: não acabou de abrir, é de outra call, foi ela quem abriu ou
 * ela já está com o painel daquela live aberto.
 */
export function openedMessage(p: Palpite, ctx: OpenedContext): string | null {
  if (!justOpened(p, ctx) || p.call_id !== ctx.callId) return null
  if (p.opener_id === ctx.myId || ctx.panelFor === p.sharer_id) return null
  return `${ctx.nameOf(p.opener_id)} abriu um palpite${liveOf(p, ctx)}: ${p.question}`
}
