import { useNow } from '../../../shared/hooks/useNow'
import { ChevronRightIcon, LockIcon, TopicIcon } from '../../../shared/ui/icons'
import { activityElapsed } from '../../activity/lib/presenceActivity'
import type { MessageTopic } from '../../chat/api/messages'
import { topicCountLabel } from '../lib/topicRules'

/** O cartão do tópico embaixo da mensagem que o abriu. */
function TopicCard({ topic, onOpen }: { topic: MessageTopic; onOpen: () => void }): React.JSX.Element {
  const elapsed = activityElapsed(Date.parse(topic.last_activity_at), useNow())
  return (
    <button
      type="button"
      data-topic={topic.id}
      onClick={onOpen}
      aria-label={`Abrir tópico ${topic.name}`}
      className="focus-ring mt-1 flex min-h-11 w-full max-w-md cursor-pointer items-center gap-3 rounded-lg border border-subtle bg-surface px-3 py-2 text-left transition-colors hover:border-normal"
    >
      {topic.locked ? (
        <LockIcon className="shrink-0 text-muted" />
      ) : (
        <TopicIcon className="shrink-0 text-muted" />
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-ds-sm font-semibold text-strong">{topic.name}</span>
        <span className="block truncate text-ds-xs text-muted">
          {topicCountLabel(topic.message_count)} · última atividade {elapsed}
        </span>
      </span>
      <ChevronRightIcon size={16} className="shrink-0 text-faint" />
    </button>
  )
}

export default TopicCard
