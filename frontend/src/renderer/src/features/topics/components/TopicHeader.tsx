import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import IconButton from '../../../shared/ui/IconButton'
import CloseButton from '../../../shared/ui/CloseButton'
import {
  ArrowLeftIcon,
  FullscreenExitIcon,
  FullscreenIcon,
  LockIcon,
  PinIcon,
  TopicIcon
} from '../../../shared/ui/icons'
import { useNow } from '../../../shared/hooks/useNow'
import PinnedMessagesPopover from '../../chat/components/PinnedMessagesPopover'
import { chatPermissionsFor } from '../../chat/lib/chatPermissions'
import { useServerAccess } from '../../servers/hooks/useServerAccess'
import { useServerStore } from '../../servers/store/serverStore'
import type { Topic } from '../api/topics'
import { topicNoun } from '../lib/topicMenu'
import { useRoomBeside } from '../hooks/useTopicView'
import { channelPath, topicPath } from '../lib/topicRoute'
import { isArchived } from '../lib/topicState'
import TopicMenuButton from './TopicMenuButton'

/** "Fechado" ou "Arquivado" ao lado do nome; ativo não mostra nada. */
function TopicStatus({ topic }: { topic: Topic }): React.JSX.Element | null {
  const now = useNow()
  if (topic.locked) {
    return (
      <span className="flex shrink-0 items-center gap-1 rounded-full bg-fg/10 px-2 py-0.5 text-ds-xs text-muted">
        <LockIcon size={12} /> Fechado
      </span>
    )
  }
  if (!isArchived(topic, now)) return null
  return (
    <span className="shrink-0 rounded-full bg-fg/10 px-2 py-0.5 text-ds-xs text-muted">Arquivado</span>
  )
}

/** Fixadas do tópico: o botão e a lista, como na barra do canal. */
function TopicPins({ topic }: { topic: Topic }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const { canModerate } = chatPermissionsFor(useServerAccess().channelPerms(topic.id))
  return (
    <>
      <IconButton
        icon={PinIcon}
        label="Mensagens fixadas"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      />
      {open && (
        <PinnedMessagesPopover
          channelId={topic.id}
          canModerate={canModerate}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}

/** O nome e, em tela cheia, o canal de onde ele saiu. */
function TopicTitle({ topic, full }: { topic: Topic; full: boolean }): React.JSX.Element {
  const channel = useServerStore((s) => s.channels.find((c) => c.id === topic.parent_id)?.name)
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <h2 title={topic.name} className="truncate text-ds-md font-semibold text-strong">
        {topic.name}
      </h2>
      {full && channel && <p className="truncate text-ds-xs text-muted">em {channel}</p>}
    </div>
  )
}

/**
 * Cabeçalho do tópico. Ao lado do canal: ir para a tela cheia e fechar. Em tela
 * cheia: voltar ao canal e, se couber, pôr de volta ao lado.
 */
function TopicHeader({
  topic,
  forum,
  full
}: {
  topic: Topic
  forum: boolean
  full: boolean
}): React.JSX.Element {
  const navigate = useNavigate()
  const beside = useRoomBeside(topic.server_id)
  const back = (): void => void navigate(channelPath(topic.server_id, topic.parent_id))
  return (
    <div className="relative flex h-14 min-w-0 flex-1 items-center gap-1 pl-2 pr-2 sm:gap-2">
      {full ? (
        <IconButton icon={ArrowLeftIcon} label="Voltar ao canal" data-topic-exit="" onClick={back} />
      ) : (
        <TopicIcon className="ml-2 shrink-0 text-muted" />
      )}
      <TopicTitle topic={topic} full={full} />
      <TopicStatus topic={topic} />
      <div className="flex shrink-0 items-center">
        <TopicPins topic={topic} />
        <TopicMenuButton topic={topic} forum={forum} />
        {beside && (
          <IconButton
            icon={full ? FullscreenExitIcon : FullscreenIcon}
            label={full ? 'Abrir ao lado do canal' : 'Abrir em tela cheia'}
            data-topic-toggle=""
            onClick={() => navigate(topicPath(topic, !full), { replace: true })}
          />
        )}
        {!full && (
          <CloseButton
            label={`Fechar painel do ${topicNoun(forum)}`}
            data-topic-exit=""
            onClick={back}
          />
        )}
      </div>
    </div>
  )
}

export default TopicHeader
