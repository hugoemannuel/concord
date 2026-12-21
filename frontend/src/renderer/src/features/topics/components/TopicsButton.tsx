import { useEffect, useState } from 'react'
import { TopicIcon } from '../../../shared/ui/icons'
import type { Channel } from '../../servers/api/channels'
import { useServerAccess } from '../../servers/hooks/useServerAccess'
import { canCreateTopicIn } from '../lib/topicRules'
import { useTopicListStore } from '../store/topicListStore'
import TopicList from './TopicList'

const hasTopics = (channel: Channel | undefined): channel is Channel =>
  Boolean(channel) && (channel?.type ?? 'text') === 'text' && !channel?.is_system

/** Botão "Tópicos" da barra do canal de texto: abre a lista (e o criar). */
function TopicsButton({ channel }: { channel: Channel | undefined }): React.JSX.Element | null {
  const access = useServerAccess()
  const [button, setButton] = useState<HTMLButtonElement | null>(null)
  const channelId = channel?.id
  const open = useTopicListStore((s) => s.channelId !== null && s.channelId === channelId)
  const close = useTopicListStore((s) => s.close)
  // Trocou de canal com a lista aberta: ela não reabre ao voltar.
  useEffect(
    () => () => {
      if (useTopicListStore.getState().channelId === channelId) close()
    },
    [channelId, close]
  )

  if (!hasTopics(channel)) return null
  return (
    <>
      <button
        ref={setButton}
        type="button"
        onClick={() => useTopicListStore.getState().toggle(channel.id)}
        title="Tópicos"
        data-topics-button=""
        aria-label="Tópicos"
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`focus-ring flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition md:size-8 ${
          open
            ? 'border-brand/50 bg-brand/15 text-strong'
            : 'border-subtle bg-fg/5 text-muted hover:border-normal hover:text-strong'
        }`}
      >
        <TopicIcon size={16} />
      </button>
      {open && (
        <TopicList
          channelId={channel.id}
          canCreate={canCreateTopicIn(channel, access.channelPerms(channel.id))}
          anchor={button}
          onClose={close}
        />
      )}
    </>
  )
}

export default TopicsButton
