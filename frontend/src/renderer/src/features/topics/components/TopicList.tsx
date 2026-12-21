import { useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import CloseButton from '../../../shared/ui/CloseButton'
import { TabBar } from '../../../shared/ui/TabBar'
import { LockIcon, PlusIcon, TopicIcon } from '../../../shared/ui/icons'
import { PinnedListSkeleton } from '../../../shared/ui/skeleton/layouts'
import { useDismiss } from '../../../shared/hooks/useDismiss'
import { focusOnEscape, insideAny } from '../../../shared/lib/dismiss'
import { useNow } from '../../../shared/hooks/useNow'
import { activityElapsed } from '../../activity/lib/presenceActivity'
import type { Topic, TopicListStatus } from '../api/topics'
import { useTopicPages, type TopicPages } from '../hooks/useTopicPages'
import { useTopicUnread } from '../hooks/useTopicUnread'
import { topicPath } from '../lib/topicRoute'
import { topicCountLabel } from '../lib/topicRules'
import { useTopicDialogStore } from '../store/topicDialogStore'

const TABS: { id: TopicListStatus; label: string }[] = [
  { id: 'active', label: 'Ativos' },
  { id: 'archived', label: 'Arquivados' }
]

const EMPTY: Record<TopicListStatus, string> = {
  active: 'Nenhum tópico ativo neste canal.',
  archived: 'Nenhum tópico arquivado neste canal.'
}

function TopicRow({ topic, onOpen }: { topic: Topic; onOpen: () => void }): React.JSX.Element {
  const { badge } = useTopicUnread(topic)
  const elapsed = activityElapsed(Date.parse(topic.last_activity_at), useNow())
  return (
    <button
      type="button"
      onClick={onOpen}
      className="focus-ring flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-lg border border-subtle bg-floating px-3 py-2 text-left transition-colors hover:border-normal"
    >
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="min-w-0 truncate text-ds-sm font-semibold text-strong">{topic.name}</span>
          {topic.locked && <LockIcon size={12} className="shrink-0 text-muted" />}
        </span>
        <span className="block truncate text-ds-xs text-muted">
          {topicCountLabel(topic.message_count)} · {elapsed}
        </span>
      </span>
      {badge && (
        <span className="shrink-0 rounded-full bg-danger px-1.5 text-ds-xxs font-bold text-white">
          {badge.label}
        </span>
      )}
    </button>
  )
}

export function TopicListBody({
  pages,
  status,
  onOpen
}: {
  pages: TopicPages
  status: TopicListStatus
  onOpen: (topic: Topic) => void
}): React.JSX.Element {
  const { topics, loading, failed, hasMore, loadMore } = pages
  if (failed && topics.length === 0) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 py-8 text-center">
        <p className="text-ds-sm text-secondary">Não foi possível carregar os tópicos.</p>
        <Button size="sm" variant="secondary" onClick={loadMore}>
          Tentar de novo
        </Button>
      </div>
    )
  }
  if (loading && topics.length === 0) return <PinnedListSkeleton />
  if (topics.length === 0) {
    return (
      <div className="flex flex-col items-center px-4 py-8 text-center">
        <span className="mb-3 flex size-12 items-center justify-center rounded-full bg-fg/5 text-muted">
          <TopicIcon size={24} />
        </span>
        <p className="text-ds-sm font-medium text-normal">{EMPTY[status]}</p>
      </div>
    )
  }
  return (
    <>
      <ul className="flex flex-col gap-2">
        {topics.map((topic) => (
          <li key={topic.id}>
            <TopicRow topic={topic} onOpen={() => onOpen(topic)} />
          </li>
        ))}
      </ul>
      {hasMore && (
        <Button variant="ghost" size="sm" className="mt-3 w-full" loading={loading} onClick={loadMore}>
          Carregar mais
        </Button>
      )}
    </>
  )
}

/** Uma aba da lista, com a busca dela. */
function TopicTab({
  channelId,
  status,
  onOpen
}: {
  channelId: string
  status: TopicListStatus
  onOpen: (topic: Topic) => void
}): React.JSX.Element {
  return <TopicListBody pages={useTopicPages(channelId, status)} status={status} onOpen={onOpen} />
}

/** A lista de tópicos do canal (ativos e arquivados), com o botão de criar. */
function TopicList({
  channelId,
  canCreate,
  anchor,
  onClose
}: {
  channelId: string
  canCreate: boolean
  /** O botão que abriu: clicar nele alterna, não fecha e reabre. */
  anchor: HTMLElement | null
  onClose: () => void
}): React.JSX.Element {
  const [status, setStatus] = useState<TopicListStatus>('active')
  const navigate = useNavigate()
  const ref = useRef<HTMLDivElement>(null)
  const id = useId()
  /** Fechou pela própria lista: o foco volta ao botão que a abriu, e não ao começo da página. */
  const closeToAnchor = (): void => {
    onClose()
    anchor?.focus()
  }
  useDismiss(
    (target) => insideAny([ref.current, anchor], target),
    focusOnEscape(onClose, () => anchor?.focus())
  )

  const tabId = (tab: string): string => `${id}-${tab}`
  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Tópicos do canal"
      className="absolute right-2 top-14 z-50 flex max-h-[min(34rem,75dvh)] w-96 max-w-[calc(100%-1rem)] flex-col rounded-xl border border-subtle bg-accent shadow-2xl"
    >
      <div className="flex shrink-0 items-center gap-2 px-4 py-3">
        <TopicIcon className="shrink-0 text-muted" />
        <h3 className="flex-1 text-ds-md font-semibold text-strong">Tópicos</h3>
        {canCreate && (
          <Button
            size="sm"
            icon={PlusIcon}
            className="pointer-coarse:min-h-10"
            onClick={() => {
              // O modal devolve o foco a quem o tinha: ao botão, porque a lista já fechou.
              closeToAnchor()
              useTopicDialogStore.getState().open({ kind: 'create', channelId })
            }}
          >
            Criar
          </Button>
        )}
        <CloseButton onClick={closeToAnchor} />
      </div>
      <TabBar
        tabs={TABS}
        active={status}
        onSelect={(tab) => setStatus(tab as TopicListStatus)}
        panelId={`${id}-lista`}
        tabId={tabId}
        label="Quais tópicos mostrar"
      />
      <div
        id={`${id}-lista`}
        role="tabpanel"
        aria-labelledby={tabId(status)}
        className="min-h-0 flex-1 overflow-y-auto p-3"
      >
        <TopicTab
          key={status}
          channelId={channelId}
          status={status}
          onOpen={(topic) => {
            onClose()
            navigate(topicPath(topic))
          }}
        />
      </div>
    </div>
  )
}

export default TopicList
