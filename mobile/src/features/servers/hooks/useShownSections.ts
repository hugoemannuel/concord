import { useNow } from '../../../shared/hooks/useNow'
import { useAuthStore } from '../../auth/store/authStore'
import { useUnreadStore } from '../../chat/store/unreadStore'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { useTopicsStore } from '../../topics/store/topicsStore'
import type { Channel, ChannelLayout } from '../api/channels'
import { channelSections, type ChannelSection } from '../lib/channelSections'
import { hidesChannel } from '../lib/hideMutedChannels'
import { hideMutedPref } from '../store/hideMutedPref'

/** As seções da lista de canais, sem os silenciados quando a pessoa pediu para ocultar. */
export function useShownSections(serverId: string | undefined, channels: Channel[], layout?: ChannelLayout | null): ChannelSection[] {
  const userId = useAuthStore((s) => s.user?.id)
  const on = hideMutedPref.useValue(userId, serverId)
  const settings = useNotifySettingsStore((s) => s.channels)
  const unread = useUnreadStore((s) => s.byChannel)
  const topics = useTopicsStore((s) => s.byId)
  const now = useNow()
  return channelSections(on ? channels.filter((c) => !hidesChannel(c.id, { settings, unread, topics, now })) : channels, layout)
}
