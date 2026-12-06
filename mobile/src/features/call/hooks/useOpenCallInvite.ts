import { router } from 'expo-router'
import { useCallback, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { openCallInvite } from '../api/callInvites'
import { callController } from '../lib/callRuntime'
import { INVITE_COPY } from '../lib/callInviteCopy'
import { InviteOpenError, openInviteAndJoin, type OpenableInvite, type OpenInviteDeps } from '../lib/openCallInvite'
import { useCallSessionStore } from '../store/callSessionStore'
import { useInviteValidityStore } from '../store/inviteValidityStore'

const liveDeps: OpenInviteDeps = {
  inDmCall: () => {
    const s = useCallSessionStore.getState()
    return s.phase !== 'idle' && s.kind === 'dm'
  },
  open: openCallInvite,
  invalid: (callId) => useInviteValidityStore.getState().markInvalid(callId, 'invitee'),
  join: async (invite) => {
    await callController.joinChannel({ id: invite.channel_id, name: invite.channel_name || INVITE_COPY.fallbackPlace, serverId: invite.server_id ?? '' })
    router.push('/chamada')
  }
}

/** "Abrir" do cartão de convite: entra na call do canal (com aviso se não der). */
export function useOpenCallInvite(invite: OpenableInvite, deps: OpenInviteDeps = liveDeps): { busy: boolean; open: () => void } {
  const [busy, setBusy] = useState(false)
  const open = useCallback(() => {
    setBusy(true)
    openInviteAndJoin(invite, deps)
      .catch((err: unknown) => showToast(err instanceof InviteOpenError ? err.message : INVITE_COPY.openFailed, 'error'))
      .finally(() => setBusy(false))
  }, [invite, deps])
  return { busy, open }
}
