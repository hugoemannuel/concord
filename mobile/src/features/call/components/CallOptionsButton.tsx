import { useState } from 'react'
import { IconButton } from '../../../shared/ui/IconButton'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { useCallSessionStore } from '../store/callSessionStore'
import { AudioOutputPicker } from './AudioOutputPicker'
import { RoomLockItem } from './RoomLockItem'

/** "Mais opções" do topo da chamada: o que não cabe na barra de baixo. */
export function CallOptionsButton() {
  const [open, setOpen] = useState(false)
  const active = useCallSessionStore((s) => s.phase === 'active')
  if (!active) return null
  const close = (): void => setOpen(false)
  return (
    <>
      <IconButton icon="ellipsis-vertical" label="Mais opções" onPress={() => setOpen(true)} />
      {open ? (
        <ModalSheet title="Opções da chamada" onClose={close}>
          <RoomLockItem onDone={close} />
          <AudioOutputPicker />
        </ModalSheet>
      ) : null}
    </>
  )
}
