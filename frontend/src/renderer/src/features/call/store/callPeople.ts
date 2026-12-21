import { useServerStore } from '../../servers/store/serverStore'
import { serverDisplayName } from '../../servers/lib/serverNames'
import { friendNicknames } from '../../personalNotes/store/friendNicknameStore'
import { callNotification, notifyDesktop } from '../../notifications/lib/notifications'
import { showToast } from '../../../shared/store/toastStore'
import { isDirectCall } from '../lib/callKind'
import type { CallKind, CallUserInfo } from './callStore'

// Nomes e lista de quem está na chamada, tirados do callStore (god file) para ele encolher.

/** O apelido de quem está na call: o do servidor dela ou, na chamada direta, o que dei à pessoa. */
function callNickname(
  state: { type: CallKind | null; serverId: string | null },
  userId: string
): string | undefined {
  if (isDirectCall(state.type)) return friendNicknames()[userId]
  if (state.type !== 'channel' || !state.serverId) return undefined
  return useServerStore.getState().nicknames?.[state.serverId]?.[userId]
}

/** Nome de quem está na call, com o apelido que vale nela. */
export function callName(
  state: { type: CallKind | null; serverId: string | null },
  user: { id: string; display_name?: string | null; username?: string | null } | undefined,
  fallback?: string
): string {
  const nickname = user ? callNickname(state, user.id) : undefined
  return serverDisplayName({ nickname }, user, fallback)
}

/** Avisa que estão me ligando, com o nome que dei à pessoa. */
export function notifyDirectCall(caller: CallUserInfo): void {
  const name = callName({ type: 'dm', serverId: null }, caller)
  notifyDesktop(callNotification({ ...caller, display_name: name }))
}

/** A pessoa recusou a minha chamada direta. */
export function announceDeclined(user: CallUserInfo): void {
  showToast.info(`${callName({ type: 'dm', serverId: null }, user)} recusou a chamada.`)
}

export function upsertParticipant(list: CallUserInfo[], user: CallUserInfo): CallUserInfo[] {
  return list.some((p) => p.id === user.id) ? list : [...list, user]
}
