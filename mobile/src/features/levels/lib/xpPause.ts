export type XpPauseReason = 'muted' | 'no_listeners' | 'afk' | 'calling'

const PAUSE_LABELS: Record<XpPauseReason, string> = {
  muted: 'XP pausado (mutado)',
  no_listeners: 'XP pausado (sem ouvintes)',
  afk: 'XP pausado (inativo)',
  calling: 'XP pausado'
}

/** Valida o motivo enviado pelo servidor em `voice:xp_status`. */
export function parseXpPauseReason(value: unknown): XpPauseReason | null {
  if (value === 'muted' || value === 'no_listeners' || value === 'afk' || value === 'calling') {
    return value
  }
  return null
}

/** Há outra pessoa na chamada que não está ensurdecida. */
export function hasOtherListener(
  participants: ReadonlyArray<{ id: string }>,
  voiceStates?: Record<string, { deafened?: boolean }>,
  meId?: string
): boolean {
  return participants.some((p) => p.id !== meId && !voiceStates?.[p.id]?.deafened)
}

export interface XpPauseInput {
  active: boolean
  muted: boolean
  deafened: boolean
  hasListener: boolean
  serverReason: XpPauseReason | null
}

/** Prioridade do motivo de pausa de XP: local imediato antes do servidor. */
export function resolveXpPauseReason({
  active,
  muted,
  deafened,
  hasListener,
  serverReason
}: XpPauseInput): XpPauseReason | null {
  if (!active) return 'calling'
  if (muted || deafened) return 'muted'
  if (!hasListener) return 'no_listeners'
  return serverReason
}

/** Rótulo exibido na barra de XP quando ela está pausada. */
export function xpPauseLabel(reason: XpPauseReason): string {
  return PAUSE_LABELS[reason]
}
