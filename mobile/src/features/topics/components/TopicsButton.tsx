import { useState } from 'react'
import { IconButton } from '../../../shared/ui/IconButton'
import { useOpenRoom } from '../hooks/useOpenRoom'
import { useRoomChannel } from '../hooks/useRoomAccess'
import { CreateTopicSheet } from './TopicFormSheet'
import { TopicListSheet } from './TopicListSheet'

/** O botão dos tópicos no topo do canal de texto (voz, sistema e o próprio tópico não têm). */
export function TopicsButton({ serverId, channelId, canCreate }: { serverId: string | undefined; channelId: string; canCreate: boolean }) {
  const [sheet, setSheet] = useState<'list' | 'create' | null>(null)
  const { channel, topic } = useRoomChannel(serverId, channelId)
  const { openTopic } = useOpenRoom()
  if (topic || channel?.type !== 'text' || channel.is_system) return null
  const close = (): void => setSheet(null)
  return (
    <>
      <IconButton icon="chatbubbles-outline" label="Tópicos" onPress={() => setSheet('list')} />
      {sheet === 'list' ? (
        <TopicListSheet
          channelId={channelId}
          onClose={close}
          onCreate={canCreate ? () => setSheet('create') : undefined}
          onOpen={(opened) => {
            close()
            openTopic(opened)
          }}
        />
      ) : null}
      {sheet === 'create' ? <CreateTopicSheet channelId={channelId} onClose={close} /> : null}
    </>
  )
}
