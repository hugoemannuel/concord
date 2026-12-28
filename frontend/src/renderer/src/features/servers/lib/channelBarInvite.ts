// Qual ação de convite a barra principal do canal exibe (sem React).

import { inviteCallId, type CallPosition } from './voiceChannelRow'

export type ChannelBarInvite =
  | { kind: 'call'; callId: string }
  | { kind: 'server' }
  | { kind: 'none' }

/**
 * ID da call ativa do canal de voz aberto (primitivo para o seletor do Zustand
 * não disparar re-render à toa). Fora de um canal de voz conectado, null.
 */
export function voiceBarCallId(
  call: CallPosition & { callId: string | null },
  channelId: string | undefined,
  channelType: string | undefined
): string | null {
  if (!channelId || channelType !== 'voice') return null
  return inviteCallId(call, channelId)
}

/** Decide entre convidar para a call ativa, para o servidor ou não mostrar botão. */
export function channelBarInvite(
  callId: string | null,
  canInviteServer: boolean
): ChannelBarInvite {
  if (callId) return { kind: 'call', callId }
  return canInviteServer ? { kind: 'server' } : { kind: 'none' }
}
