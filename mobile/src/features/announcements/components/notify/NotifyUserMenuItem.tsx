import { MenuItem } from '../../../../shared/ui/MenuItem'
import { useAuthStore } from '../../../auth/store/authStore'
import { isSystemBot } from '../../../music/lib/bots'
import { useAvisosStore } from '../../store/avisosStore'

interface NotifyUserMenuItemProps {
  userId: string
  isBot?: boolean
  onPress: () => void
}

/** "Notificar" no "Mais" do perfil de outra pessoa: só para o time, e nunca para bots nem para si. */
export function NotifyUserMenuItem({ userId, isBot, onPress }: NotifyUserMenuItemProps) {
  const canManage = useAvisosStore((s) => s.canManage)
  const isMe = useAuthStore((s) => s.user?.id === userId)
  if (!canManage || isMe || isBot || isSystemBot(userId)) return null
  return <MenuItem icon="megaphone-outline" label="Notificar" onPress={onPress} />
}
