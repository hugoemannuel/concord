// Estado da conexão ao vivo e o aviso no topo do app. Porte adaptado de
// frontend/src/renderer/src/shared/lib/wsStatus.ts. Puro: quem chama passa a hora e se há rede. No celular o
// "conectando" também avisa se demorar: rede ruim deixa o pedido pendurado por muitos segundos sem falhar.

/** Sem conexão por mais que isso: aparece "Sem conexão — tentando reconectar…". */
export const LOST_NOTICE_DELAY_MS = 1500
/** Reinício planejado (1012): um deploy leva menos que isso, então só avisa se passar. */
export const RESTART_NOTICE_DELAY_MS = 3000
/** Conectando (o app abriu ou voltou do segundo plano) sem resposta nem erro. */
export const CONNECTING_NOTICE_DELAY_MS = 5000
/** Quanto tempo o "Reconectado" fica na tela. */
export const RECONNECTED_NOTICE_MS = 2500

export type WsPhase = 'idle' | 'connecting' | 'open' | 'lost'

export interface WsStatus {
  phase: WsPhase
  /** Desde quando está sem conexão (null em 'idle' e 'open'). */
  lostAt: number | null
  /** O servidor avisou que estava reiniciando (close 1012). */
  planned: boolean
  /** Tentativa de reconexão agendada/em andamento (1 = a primeira). */
  attempt: number
  /** Voltou depois de um aviso visível: mostra "Reconectado" por um instante. */
  reconnectedAt: number | null
}

export type WsStatusEvent =
  | { type: 'connect' }
  | { type: 'open' }
  | { type: 'lost'; planned: boolean; attempt: number }
  | { type: 'stop' }

export const INITIAL_WS_STATUS: WsStatus = { phase: 'idle', lostAt: null, planned: false, attempt: 0, reconnectedAt: null }

export type ConnectionBanner = { kind: 'offline' } | { kind: 'lost'; attempt: number } | { kind: 'restarting' } | { kind: 'reconnected' }

/** Quanto esperar antes de avisar que falta conexão. */
function noticeDelay(status: WsStatus): number {
  if (status.phase === 'connecting') return CONNECTING_NOTICE_DELAY_MS
  return status.planned ? RESTART_NOTICE_DELAY_MS : LOST_NOTICE_DELAY_MS
}

/** Aviso a mostrar agora (null = nenhum). */
export function connectionBanner(status: WsStatus, online: boolean, now: number): ConnectionBanner | null {
  if (status.phase === 'idle') return null
  if (!online) return { kind: 'offline' }
  if (status.lostAt !== null) {
    if (now - status.lostAt < noticeDelay(status)) return null
    return status.planned ? { kind: 'restarting' } : { kind: 'lost', attempt: Math.max(1, status.attempt) }
  }
  const back = status.reconnectedAt
  return back !== null && now - back < RECONNECTED_NOTICE_MS ? { kind: 'reconnected' } : null
}

/**
 * Quando o aviso pode mudar sozinho (fim de uma espera); null = só muda com
 * um evento. A tela agenda um timer para essa hora.
 */
export function nextBannerChange(status: WsStatus, online: boolean, now: number): number | null {
  if (status.phase === 'idle' || !online) return null
  let at: number | null = null
  if (status.lostAt !== null) at = status.lostAt + noticeDelay(status)
  else if (status.reconnectedAt !== null) at = status.reconnectedAt + RECONNECTED_NOTICE_MS
  return at !== null && at > now ? at : null
}

function onLost(status: WsStatus, event: { planned: boolean; attempt: number }, now: number): WsStatus {
  return {
    phase: 'lost',
    // Conectando e falhou: a espera do aviso conta a partir da falha, não de quando começou a tentar.
    lostAt: status.phase === 'lost' && status.lostAt !== null ? status.lostAt : now,
    planned: event.planned,
    attempt: event.attempt,
    reconnectedAt: null
  }
}

function onOpen(status: WsStatus, now: number, online: boolean): WsStatus {
  const shown = connectionBanner(status, online, now)
  const wasWarning = shown !== null && shown.kind !== 'reconnected'
  return { ...INITIAL_WS_STATUS, phase: 'open', reconnectedAt: wasWarning ? now : null }
}

export function wsStatusReducer(status: WsStatus, event: WsStatusEvent, now: number, online: boolean): WsStatus {
  if (event.type === 'connect') return { ...INITIAL_WS_STATUS, phase: 'connecting', lostAt: now }
  // Saiu da conta ou foi para o segundo plano; um evento atrasado depois disso não ressuscita o aviso.
  if (event.type === 'stop' || status.phase === 'idle') return INITIAL_WS_STATUS
  return event.type === 'lost' ? onLost(status, event, now) : onOpen(status, now, online)
}
