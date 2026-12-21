import { useNavigate, useParams } from 'react-router-dom'
import { LockIcon } from '../../../shared/ui/icons'
import { useNow } from '../../../shared/hooks/useNow'
import type { Channel } from '../../servers/api/channels'
import type { Topic } from '../api/topics'
import { useRoomNews, useTopicUnread } from '../hooks/useTopicUnread'
import { topicPath } from '../lib/topicRoute'
import { sidebarTopics } from '../lib/topicState'
import { useTopicStore } from '../store/topicStore'
import { useTopicListStore } from '../store/topicListStore'

function SidebarTopicRow({ topic, active }: { topic: Topic; active: boolean }): React.JSX.Element {
  const navigate = useNavigate()
  const { badge, muted } = useTopicUnread(topic)
  const tone = active ? 'bg-fg/10 text-strong' : 'text-muted hover:bg-fg/6 hover:text-normal'
  const weight = badge && !active ? 'font-semibold text-normal' : 'font-medium'
  return (
    <button
      type="button"
      title={topic.name}
      data-topic={topic.id}
      aria-current={active ? 'page' : undefined}
      onClick={() => navigate(topicPath(topic))}
      className={`focus-ring-inset flex min-h-7 w-full cursor-pointer items-center gap-1.5 rounded-md px-2 text-left text-ds-sm transition-colors pointer-coarse:min-h-10 ${tone} ${weight} ${
        muted && !active && !badge ? 'opacity-50' : ''
      }`}
    >
      <span className="min-w-0 flex-1 truncate">{topic.name}</span>
      {topic.locked && <LockIcon size={12} className="shrink-0 text-faint" />}
      {badge && (
        <span
          title={badge.mention ? 'Menções' : undefined}
          className="shrink-0 rounded-full bg-danger px-1.5 text-ds-xxs font-bold text-white"
        >
          {badge.label}
        </span>
      )}
    </button>
  )
}

/**
 * Os tópicos ativos do canal, aninhados embaixo dele na barra lateral. De um
 * fórum, só os posts que a pessoa segue.
 */
function SidebarTopics({ channel }: { channel: Channel }): React.JSX.Element | null {
  const { topicId } = useParams<{ topicId: string }>()
  const navigate = useNavigate()
  const topics = useTopicStore((s) => s.byId)
  const forum = channel.type === 'forum'
  const { shown, hidden } = sidebarTopics(topics, {
    parentId: channel.id,
    forum,
    now: useNow(),
    activeId: topicId,
    hasNews: useRoomNews()
  })
  if (shown.length === 0) return null
  const openList = (): void => {
    navigate(`/servers/${channel.server_id}/channels/${channel.id}`)
    if (!forum) useTopicListStore.getState().show(channel.id)
  }
  return (
    <ul
      aria-label={`${forum ? 'Posts' : 'Tópicos'} de ${channel.name}`}
      data-no-drag
      className="ml-5 flex flex-col gap-0.5 border-l border-subtle py-0.5 pl-2"
    >
      {shown.map((topic) => (
        <li key={topic.id}>
          <SidebarTopicRow topic={topic} active={topic.id === topicId} />
        </li>
      ))}
      {hidden > 0 && (
        <li>
          <button
            type="button"
            onClick={openList}
            className="focus-ring-inset flex min-h-7 w-full cursor-pointer items-center rounded-md px-2 text-left text-ds-xs text-muted hover:bg-fg/6 hover:text-normal pointer-coarse:min-h-10"
          >
            Ver mais {hidden}
          </button>
        </li>
      )}
    </ul>
  )
}

export default SidebarTopics
