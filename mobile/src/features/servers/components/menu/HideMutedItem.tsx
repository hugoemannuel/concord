import { MenuItem } from '../../../../shared/ui/MenuItem'
import { useAuthStore } from '../../../auth/store/authStore'
import { hideMutedPref } from '../../store/hideMutedPref'

/** "Ocultar canais silenciados": liga e desliga neste servidor. */
export function HideMutedItem({ serverId }: { serverId: string }) {
  const userId = useAuthStore((s) => s.user?.id)
  const on = hideMutedPref.useValue(userId, serverId)
  if (!userId) return null
  return <MenuItem icon={on ? 'checkbox' : 'square-outline'} label="Ocultar canais silenciados" checked={on} onPress={() => hideMutedPref.set(userId, serverId, !on)} />
}
