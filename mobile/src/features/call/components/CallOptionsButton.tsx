import { useState } from 'react'
import { IconButton } from '../../../shared/ui/IconButton'
import { MenuItem, MenuList } from '../../../shared/ui/MenuItem'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useScreenShareStore } from '../store/screenShareStore'
import { AudioOutputPicker } from './AudioOutputPicker'
import { ConnectionSheet } from './ConnectionSheet'
import { LiveStatsSheet } from './LiveStatsSheet'
import { RoomLockItem } from './RoomLockItem'
import { ScreenQualityPicker } from './ScreenQualityPicker'

type Panel = 'menu' | 'connection' | 'stats'

/** "Mais opções" do topo da chamada: o que não cabe na barra de baixo. */
export function CallOptionsButton() {
  const [panel, setPanel] = useState<Panel | null>(null)
  const active = useCallSessionStore((s) => s.phase === 'active')
  const sharing = useScreenShareStore((s) => s.sharing)
  const meId = useAuthStore((s) => s.user?.id ?? '')
  if (!active) return null
  const close = (): void => setPanel(null)
  return (
    <>
      <IconButton icon="ellipsis-vertical" label="Mais opções" onPress={() => setPanel('menu')} />
      {panel === 'connection' ? <ConnectionSheet onClose={close} /> : null}
      {panel === 'stats' ? <LiveStatsSheet userId={meId} local onClose={close} /> : null}
      {panel === 'menu' ? (
        <ModalSheet title="Opções da chamada" onClose={close}>
          <RoomLockItem onDone={close} />
          <MenuList>
            <MenuItem icon="cellular-outline" label="Conexão de voz" onPress={() => setPanel('connection')} />
            {sharing ? <MenuItem icon="stats-chart-outline" label="Estatísticas da transmissão" onPress={() => setPanel('stats')} /> : null}
          </MenuList>
          <AudioOutputPicker />
          <ScreenQualityPicker />
        </ModalSheet>
      ) : null}
    </>
  )
}
