import { useState } from 'react'
import { IconButton } from '../../../shared/ui/IconButton'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useCanInviteGuests } from '../hooks/useCanInviteGuests'
import { GUEST_COPY } from '../lib/guestCopy'
import { GuestInviteSheet } from './GuestInviteSheet'

/** "Convidar visitante" no topo da call do canal de voz: só para quem tem a permissão no canal. */
export function GuestInviteEntry() {
  const serverId = useCallSessionStore((s) => s.serverId)
  const channelId = useCallSessionStore((s) => (s.phase === 'active' ? s.channelId : null))
  const allowed = useCanInviteGuests(serverId, channelId)
  const [open, setOpen] = useState(false)
  if (!allowed || !channelId) return null
  return (
    <>
      <IconButton icon="link" label={GUEST_COPY.button} onPress={() => setOpen(true)} />
      {open ? <GuestInviteSheet channelId={channelId} onClose={() => setOpen(false)} /> : null}
    </>
  )
}
