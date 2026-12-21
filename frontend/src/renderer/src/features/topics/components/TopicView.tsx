import Button from '../../../shared/ui/Button'
import { ComposerSkeleton, MessageListSkeleton } from '../../../shared/ui/skeleton/layouts'
import { PostTagsBar } from '../../forum/components/PostTags'
import type { OpenTopic } from '../hooks/useTopicView'
import TopicChat from './TopicChat'
import TopicHeader from './TopicHeader'

/** O cabeçalho do tópico (vazio enquanto ele não chega). */
export function TopicBar({ open, full }: { open: OpenTopic; full: boolean }): React.JSX.Element {
  if (!open.topic) return <div className="h-14 flex-1" />
  return <TopicHeader topic={open.topic} forum={open.forum} full={full} />
}

/** As mensagens do tópico, o esqueleto enquanto ele não chega ou o erro com "tentar de novo". */
export function TopicBody({ open }: { open: OpenTopic }): React.JSX.Element {
  if (open.topic) {
    return (
      <>
        {open.forum && <PostTagsBar topic={open.topic} />}
        <TopicChat key={open.topic.id} topic={open.topic} forum={open.forum} />
      </>
    )
  }
  if (open.failed) {
    return (
      <div role="alert" className="m-auto flex flex-col items-center gap-3 p-6 text-center">
        <p className="text-ds-sm text-secondary">Não foi possível abrir o tópico.</p>
        <Button size="sm" variant="secondary" onClick={open.retry}>
          Tentar de novo
        </Button>
      </div>
    )
  }
  return (
    <>
      <div className="min-h-0 flex-1">
        <MessageListSkeleton label="Carregando tópico…" />
      </div>
      <ComposerSkeleton />
    </>
  )
}

/** O tópico na coluna da direita, de cima a baixo, no lugar dos membros. */
export function TopicPanel({ open }: { open: OpenTopic }): React.JSX.Element {
  return (
    <aside
      aria-label={open.topic?.name ?? 'Tópico'}
      className="flex w-[clamp(20rem,36vw,34rem)] shrink-0 flex-col border-l border-subtle bg-primary"
    >
      <header className="flex shrink-0 border-b border-subtle">
        <TopicBar open={open} full={false} />
      </header>
      <TopicBody open={open} />
    </aside>
  )
}
