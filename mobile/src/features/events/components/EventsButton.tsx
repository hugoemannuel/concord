import { useState } from 'react'
import { IconButton } from '../../../shared/ui/IconButton'
import { EventsSheet } from './EventsSheet'

interface EventsButtonProps {
  serverId: string
  roomNameOf: (channelId: string) => string | null
  onJoinRoom?: (channelId: string) => void
}

/** Calendário no topo da lista de canais: abre os eventos do servidor. */
export function EventsButton({ serverId, roomNameOf, onJoinRoom }: EventsButtonProps) {
  const [open, setOpen] = useState(false)
  const join = onJoinRoom
    ? (channelId: string) => {
        setOpen(false)
        onJoinRoom(channelId)
      }
    : undefined
  return (
    <>
      <IconButton icon="calendar-outline" label="Eventos do servidor" onPress={() => setOpen(true)} />
      {open ? <EventsSheet serverId={serverId} roomNameOf={roomNameOf} onJoinRoom={join} onClose={() => setOpen(false)} /> : null}
    </>
  )
}
