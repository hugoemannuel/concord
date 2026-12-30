import { showToast } from '../../../shared/store/toastStore'
import { useServerSettingsAccess } from '../../servers/hooks/useServerSettingsAccess'
import { Perm } from '../../servers/lib/permissions'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { liftCastigo } from '../api/castigos'
import type { DirectPowers } from '../lib/castigo'
import { CASTIGO_COPY, castigoErrorMessage } from '../lib/castigoCopy'
import { castigoMenu, type CastigoMenu } from '../lib/castigoMenu'
import { useCastigoStore } from '../store/castigoStore'

/** Quem vai de castigo e o que eu posso fazer (a moderação de voz de cada efeito e a call em comum). */
export interface CastigoTarget extends DirectPowers {
  serverId: string
  userId: string
  name: string
  /** A call em que os dois estamos (abre votação). */
  callId?: string
  /** Tem permissão START_CASTIGO no servidor. */
  canStartVote: boolean
}

export interface CastigoTargetState extends CastigoMenu {
  target: CastigoTarget
  lift: () => Promise<void>
}

/** O castigo no menu de alguém da call (o useCastigoMenu do desktop): pode abrir, pode tirar. */
export function useCastigoTarget(serverId: string, callId: string | null, userId: string, name: string): CastigoTargetState {
  const access = useServerSettingsAccess(serverId)
  const isMember = useServerMembersStore((s) => (s.byServer[serverId] ?? []).some((m) => m.user_id === userId))
  const castigo = useCastigoStore((s) => s.byServer[serverId]?.[userId])
  const canAct = access.canActOnMember(userId)
  const canStartVote = canAct && access.can(Perm.START_CASTIGO)
  const target: CastigoTarget = {
    serverId,
    userId,
    name,
    callId: callId ?? undefined,
    canStartVote,
    canMute: canAct && access.can(Perm.MUTE_MEMBERS),
    canDeafen: canAct && access.can(Perm.DEAFEN_MEMBERS),
    canDisconnect: canAct && access.can(Perm.DISCONNECT_MEMBERS)
  }
  const menu = castigoMenu({ eligible: isMember && canAct, sharedCallId: target.callId, canStartVote, powers: target, castigo, now: Date.now() })
  return {
    ...menu,
    target,
    lift: async () => {
      try {
        await liftCastigo(serverId, userId)
        showToast(CASTIGO_COPY.lifted(name))
      } catch (err) {
        showToast(castigoErrorMessage(err, CASTIGO_COPY.liftFailed), 'error')
      }
    }
  }
}
