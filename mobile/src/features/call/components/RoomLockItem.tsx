import { realtime } from '../../../shared/api/realtime'
import { MenuItem, MenuList } from '../../../shared/ui/MenuItem'
import { useCanLockCall } from '../hooks/useCanLockCall'
import { toggleRoomLock } from '../lib/roomLock'
import { useCallLockAccessStore } from '../store/callLockAccessStore'

/** Trancar ou destrancar a sala, só para quem pode: trancada, entrar pede permissão a quem está dentro. */
export function RoomLockItem({ onDone }: { onDone: () => void }) {
  const canLock = useCanLockCall()
  const locked = useCallLockAccessStore((s) => s.locked)
  if (!canLock) return null
  const toggle = (): void => {
    toggleRoomLock((type, payload) => realtime.sendEvent(type, payload))
    onDone()
  }
  return (
    <MenuList>
      <MenuItem icon={locked ? 'lock-open' : 'lock-closed'} label={locked ? 'Destrancar sala' : 'Trancar sala'} onPress={toggle} />
    </MenuList>
  )
}
