import type { CallStateResponse } from '../../../call/api/calls'
import type { CallSession } from '../../../call/store/callSessionStore'

// Onde a pessoa está em call e se dá para assistir à transmissão dela a partir do perfil, adaptado do desktop
// (frontend/.../features/call/lib/screenPreview.ts). Puro.

/** Em que canal de voz do servidor a pessoa está ("Em call" no cartão). */
export interface CardVoice {
  callId: string
  channelId: string
  /** Transmitindo a tela agora. */
  live: boolean
  /** Sala trancada: só entra quem já está nela. */
  locked: boolean
}

export function cardVoiceOf(calls: CallStateResponse[], userId: string): CardVoice | null {
  for (const { call, participants, screen_sharing } of calls) {
    if (!call?.channel_id || call.status === 'ended') continue
    if (!participants.some((p) => p.user_id === userId)) continue
    return { callId: call.id, channelId: call.channel_id, live: (screen_sharing ?? []).includes(userId), locked: Boolean(call.locked) }
  }
  return null
}

/**
 * O que o botão faz:
 * - watch: estou na mesma chamada, só assistir;
 * - join: a chamada é num canal de voz do servidor em que posso entrar.
 */
export type LiveTarget = { kind: 'watch'; callId: string } | { kind: 'join'; callId: string; channelId: string }

export interface LiveInput {
  userId: string
  meId: string | undefined
  call: Pick<CallSession, 'phase' | 'callId'>
  /** Quem transmite na chamada em que estou. */
  sharers: string[]
  voice: CardVoice | null
  canConnect: (channelId: string) => boolean
}

/** Sala trancada (sem eu dentro) e canal em que não posso entrar não mostram nada: a prévia é de quem poderia assistir. */
export function liveTarget({ userId, meId, call, sharers, voice, canConnect }: LiveInput): LiveTarget | null {
  if (userId === meId) return null
  const myCallId = call.phase === 'active' ? call.callId : null
  if (myCallId && sharers.includes(userId)) return { kind: 'watch', callId: myCallId }
  if (!voice?.live) return null
  if (voice.callId === myCallId) return { kind: 'watch', callId: myCallId }
  if (voice.locked || !canConnect(voice.channelId)) return null
  return { kind: 'join', callId: voice.callId, channelId: voice.channelId }
}

/** Entrar no canal dela me tira de outra chamada (outro canal, DM ou grupo): pede confirmação. */
export function needsLeaveConfirm(call: Pick<CallSession, 'phase' | 'channelId'>, target: LiveTarget): boolean {
  return target.kind === 'join' && call.phase !== 'idle' && call.channelId !== target.channelId
}
