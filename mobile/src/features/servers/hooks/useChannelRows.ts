import { useMemo } from 'react'
import { useNow } from '../../../shared/hooks/useNow'
import { useStableCallback } from '../../../shared/hooks/useStableCallback'
import { useAuthStore } from '../../auth/store/authStore'
import { useUnreadStore } from '../../chat/store/unreadStore'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { useTopicsStore } from '../../topics/store/topicsStore'
import type { Channel, ChannelCategory, ChannelLayout } from '../api/channels'
import { channelSections, type ChannelSection } from '../lib/channelSections'
import { hidesChannel } from '../lib/hideMutedChannels'
import { hideMutedPref } from '../store/hideMutedPref'
import { useCollapsedCategories } from './useCollapsedCategories'

/** Uma seção como a lista desenha: recolhida, os canais dela não aparecem. */
export interface ChannelRowSection extends Omit<ChannelSection, 'channels'> {
  category?: ChannelCategory
  collapsed: boolean
  data: Channel[]
}

const NOTHING: Record<string, never> = {}

/** Os canais que ficam na lista quando a pessoa pediu para ocultar os silenciados; sem isso, todos. */
function useVisibleChannels(serverId: string | undefined, channels: Channel[]): Channel[] {
  const userId = useAuthStore((s) => s.user?.id)
  const on = hideMutedPref.useValue(userId, serverId)
  // Desligado, uma mensagem nova não pode redesenhar a lista inteira.
  const settings = useNotifySettingsStore((s) => (on ? s.channels : NOTHING))
  const unread = useUnreadStore((s) => (on ? s.byChannel : NOTHING))
  const mentions = useUnreadStore((s) => (on ? s.mentionsByChannel : NOTHING))
  const topics = useTopicsStore((s) => (on ? s.byId : NOTHING))
  const now = useNow()
  return useMemo(
    () => (on ? channels.filter((c) => !hidesChannel(c.id, { settings, unread, mentions, topics, now })) : channels),
    [on, channels, settings, unread, mentions, topics, now]
  )
}

/** As seções da lista de canais, já sem os silenciados ocultos e com as categorias recolhidas. */
export function useChannelRows(serverId: string | undefined, channels: Channel[], layout?: ChannelLayout | null) {
  const visible = useVisibleChannels(serverId, channels)
  const { ids, toggle } = useCollapsedCategories(serverId)
  const sections = useMemo(
    () =>
      channelSections(visible, layout).map(({ channels: data, ...section }): ChannelRowSection => {
        const category = layout?.categories.find((c) => c.id === section.key)
        const collapsed = category !== undefined && ids.includes(category.id)
        return { ...section, category, collapsed, data: collapsed ? [] : data }
      }),
    [visible, layout, ids]
  )
  return { sections, toggle: useStableCallback(toggle) }
}
