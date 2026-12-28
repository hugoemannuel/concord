import { parseXpPauseReason } from './xpPause'

export interface LocalVoiceView {
  status: string
  callId: string | null
  muted: boolean
  deafened: boolean
}

export interface ServerVoiceView {
  muted?: boolean
  deafened?: boolean
}

interface XpStatusPayload {
  call_id?: string
  earning?: boolean
  reason?: unknown
}

function isMutedPauseEvent(event: { type: string; payload: unknown }, callId: string): boolean {
  if (event.type !== 'voice:xp_status') return false
  const p = event.payload as XpStatusPayload | null
  return p?.call_id === callId && p.earning === false && parseXpPauseReason(p.reason) === 'muted'
}

/** O servidor mandou `voice:xp_status` dizendo "mutado", mas aqui estou com microfone e fone abertos. */
export function isStaleServerMuteStatus(
  event: { type: string; payload: unknown },
  local: LocalVoiceView
): boolean {
  if (local.status !== 'active' || !local.callId) return false
  if (local.muted || local.deafened) return false
  return isMutedPauseEvent(event, local.callId)
}

/** A foto de voz vinda do servidor para mim diverge do meu estado local na call ativa. */
export function isStaleOwnVoiceState(
  local: LocalVoiceView,
  server: ServerVoiceView | undefined
): boolean {
  if (local.status !== 'active' || !local.callId || !server) return false
  return Boolean(server.muted) !== local.muted || Boolean(server.deafened) !== local.deafened
}

/** Acabei de abrir o microfone e o fone (saiu de mutado/ensurdecido na mesma call). */
export function didUnmuteLocally(prev: LocalVoiceView, next: LocalVoiceView): boolean {
  if (!next.callId || prev.callId !== next.callId) return false
  const wasSilent = prev.muted || prev.deafened
  const isSilent = next.muted || next.deafened
  return wasSilent && !isSilent
}

/** Intervalo mínimo entre reenvios automáticos de `call:voice` para evitar rajadas. */
export const VOICE_RESYNC_COOLDOWN_MS = 3_000

export interface VoiceResyncGate {
  allow: (callId: string) => boolean
  reset: () => void
}

/** Gate de cooldown por call para reenvios automáticos de `call:voice`. */
export function createVoiceResyncGate(
  now: () => number = Date.now,
  cooldownMs = VOICE_RESYNC_COOLDOWN_MS
): VoiceResyncGate {
  let lastCallId: string | null = null
  let lastAt = -Infinity
  return {
    allow(callId: string): boolean {
      const t = now()
      if (callId === lastCallId && t - lastAt < cooldownMs) return false
      lastCallId = callId
      lastAt = t
      return true
    },
    reset(): void {
      lastCallId = null
      lastAt = -Infinity
    }
  }
}
