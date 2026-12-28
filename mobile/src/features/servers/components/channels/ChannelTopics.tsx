import { useShallow } from 'zustand/react/shallow'
import { useUnreadStore } from '../../../chat/store/unreadStore'
import { useMutedChannels } from '../../../notifications/hooks/useMutedChannels'
import { SidebarTopics } from '../../../topics/components/SidebarTopics'
import { useTopicsStore } from '../../../topics/store/topicsStore'
import type { Channel } from '../../api/channels'

function Topics({ channel, topicIds, muted }: { channel: Channel; topicIds: string[]; muted: boolean }) {
  const { isChannelMuted } = useMutedChannels(undefined)
  const unread = useUnreadStore(useShallow((s) => Object.fromEntries(topicIds.map((id) => [id, s.byChannel[id] ?? 0]))))
  return <SidebarTopics channel={channel} unread={unread} isMuted={(id) => muted || isChannelMuted(id)} />
}

/** Os tópicos embaixo do canal, só quando ele tem algum: redesenha com as não lidas deles, não com as dos outros canais. */
export function ChannelTopics({ channel, muted }: { channel: Channel; muted: boolean }) {
  const topicIds = useTopicsStore(
    useShallow((s) =>
      Object.values(s.byId)
        .filter((topic) => topic.parent_id === channel.id)
        .map((topic) => topic.id)
    )
  )
  return topicIds.length > 0 ? <Topics channel={channel} topicIds={topicIds} muted={muted} /> : null
}
