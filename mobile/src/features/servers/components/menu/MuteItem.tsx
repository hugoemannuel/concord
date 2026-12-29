import { showToast } from '../../../../shared/store/toastStore'
import { useNow } from '../../../../shared/hooks/useNow'
import { MenuItem, MenuList } from '../../../../shared/ui/MenuItem'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { DEFAULT_NOTIFY_SETTINGS, MUTE_DURATIONS, type NotifySettings } from '../../../notifications/lib/notificationMute'
import { useNotifySettingsStore } from '../../../notifications/store/notifySettingsStore'
import { mutedSettings, serverMuteChoice, unmutedSettings } from '../../lib/serverMute'

const useSettings = (serverId: string): NotifySettings => useNotifySettingsStore((s) => s.servers[serverId]) ?? DEFAULT_NOTIFY_SETTINGS

function save(serverId: string, next: NotifySettings): void {
  useNotifySettingsStore
    .getState()
    .saveServer(serverId, next)
    .catch(() => showToast('Não foi possível silenciar o servidor.', 'error'))
}

/** "Silenciar servidor" abre as durações; silenciado, vira "Reativar servidor". */
export function MuteItem({ serverId, onPick, onClose }: { serverId: string; onPick: () => void; onClose: () => void }) {
  const current = useSettings(serverId)
  if (serverMuteChoice(current, useNow()).kind === 'durations') return <MenuItem icon="notifications-off-outline" label="Silenciar servidor" onPress={onPick} />
  const unmute = (): void => {
    onClose()
    save(serverId, unmutedSettings(current))
  }
  return <MenuItem icon="notifications-outline" label="Reativar servidor" onPress={unmute} />
}

/** As durações de "Silenciar servidor". */
export function MuteDurations({ serverId, onBack, onClose }: { serverId: string; onBack: () => void; onClose: () => void }) {
  const current = useSettings(serverId)
  const mute = (ms: number | null): void => {
    onClose()
    save(serverId, mutedSettings(current, ms, Date.now()))
  }
  return (
    <ModalSheet title="Silenciar servidor" onClose={onClose} onBack={onBack}>
      <MenuList>
        {MUTE_DURATIONS.map(({ label, ms }) => (
          <MenuItem key={label} icon="time-outline" label={label} onPress={() => mute(ms)} />
        ))}
      </MenuList>
    </ModalSheet>
  )
}
