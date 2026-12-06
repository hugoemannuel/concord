import { useState } from 'react'
import { IconButton } from '../../../shared/ui/IconButton'
import { INVITE_COPY } from '../lib/callInviteCopy'
import { useCallSessionStore } from '../store/callSessionStore'
import { CallInviteSheet } from './CallInviteSheet'

/** "Convidar para a call" do topo da tela da chamada: só em canal de voz (a call de DM não tem convite). */
export function CallInviteButton() {
  const callId = useCallSessionStore((s) => s.callId)
  const serverId = useCallSessionStore((s) => s.serverId)
  const channelId = useCallSessionStore((s) => s.channelId)
  const [open, setOpen] = useState(false)
  if (!callId || !serverId || !channelId) return null
  return (
    <>
      <IconButton icon="person-add" label={INVITE_COPY.buttonLabel} onPress={() => setOpen(true)} />
      {open ? <CallInviteSheet callId={callId} serverId={serverId} onClose={() => setOpen(false)} /> : null}
    </>
  )
}
