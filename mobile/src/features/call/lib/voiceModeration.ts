// Moderação de voz no app (o UserContextMenuModeration e o voiceMove do desktop).
import type { CallStateResponse } from '../api/calls'
import { Perm } from '../../servers/lib/permissions'
import type { ServerAccess } from '../../servers/lib/serverAccess'
import { toVoice } from './callResync'
import type { VoiceState } from './callTypes'

/** Onde a pessoa está falando: a call, o canal de voz e o estado da voz dela. */
export interface VoiceSpot {
  callId: string
  channelId: string
  voice: VoiceState
}

/** Em qual canal de voz do servidor a pessoa está (calls de `listServerCalls`), ou null. */
export function voiceSpotOf(calls: CallStateResponse[], userId: string): VoiceSpot | null {
  for (const state of calls) {
    const call = state.call
    if (!call?.channel_id || call.status === 'ended') continue
    const me = state.participants.find((p) => p.user_id === userId)
    if (me) return { callId: call.id, channelId: call.channel_id, voice: toVoice(me) }
  }
  return null
}

export interface VoicePowers {
  mute: boolean
  deafen: boolean
  disconnect: boolean
  move: boolean
}

/**
 * Cada poder pede a permissão no canal em que a pessoa está e cargo mais alto igual ou maior que o dela
 * (sem imunidade do dono). Eu mesmo não me modero pelo menu.
 */
export function voicePowers(
  access: Pick<ServerAccess, 'canModerateVoiceMember' | 'canInChannel'>,
  meId: string | undefined,
  userId: string,
  channelId: string
): VoicePowers {
  const allowed = Boolean(meId) && meId !== userId && access.canModerateVoiceMember(userId)
  const has = (want: number): boolean => allowed && access.canInChannel(channelId, want)
  return { mute: has(Perm.MUTE_MEMBERS), deafen: has(Perm.DEAFEN_MEMBERS), disconnect: has(Perm.DISCONNECT_MEMBERS), move: has(Perm.MOVE_MEMBERS) }
}

/** "Mover para": os outros canais de voz do servidor. */
export function moveTargets(
  channels: { id: string; name: string; type?: string }[],
  fromChannel: string,
  canMove: boolean
): { id: string; name: string }[] {
  if (!canMove) return []
  return channels.filter((c) => c.type === 'voice' && c.id !== fromChannel).map(({ id, name }) => ({ id, name }))
}

/** Um item da moderação de voz: o texto e o ícone dependem do estado de agora (silenciar ↔ liberar). */
export interface VoiceMenuItem {
  key: 'mute' | 'deafen' | 'disconnect'
  label: string
  icon: 'mic-outline' | 'mic-off-outline' | 'volume-high-outline' | 'volume-mute-outline' | 'exit-outline'
  fallback: string
  danger?: boolean
}

/** Os itens que eu posso usar, na ordem do menu do desktop (o "Mover para" vem à parte). */
export function voiceMenuItems(voice: VoiceState, powers: VoicePowers): VoiceMenuItem[] {
  const items: VoiceMenuItem[] = []
  if (powers.mute) {
    items.push(
      voice.serverMuted
        ? { key: 'mute', label: 'Liberar a fala no servidor', icon: 'mic-outline', fallback: 'Não foi possível silenciar.' }
        : { key: 'mute', label: 'Silenciar no servidor', icon: 'mic-off-outline', fallback: 'Não foi possível silenciar.' }
    )
  }
  if (powers.deafen) {
    items.push(
      voice.serverDeafened
        ? { key: 'deafen', label: 'Liberar o áudio no servidor', icon: 'volume-high-outline', fallback: 'Não foi possível ensurdecer.' }
        : { key: 'deafen', label: 'Ensurdecer no servidor', icon: 'volume-mute-outline', fallback: 'Não foi possível ensurdecer.' }
    )
  }
  if (powers.disconnect) items.push({ key: 'disconnect', label: 'Desconectar da chamada', icon: 'exit-outline', fallback: 'Não foi possível desconectar.', danger: true })
  return items
}
