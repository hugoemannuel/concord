import { useNavigate } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import CloseButton from '../../../shared/ui/CloseButton'
import IconButton from '../../../shared/ui/IconButton'
import { ArrowLeftIcon } from '../../../shared/ui/icons'
import { ComposerSkeleton, MessageListSkeleton } from '../../../shared/ui/skeleton/layouts'
import { PostTagsBar } from '../../forum/components/PostTags'
import type { OpenTopic } from '../hooks/useTopicView'
import TopicChat from './TopicChat'
import TopicHeader from './TopicHeader'

/** Enquanto o tópico não chega (ou se não veio), já dá para sair dele. */
function PendingHeader({ full, back }: { full: boolean; back: string }): React.JSX.Element {
  const navigate = useNavigate()
  const leave = (): void => void navigate(back)
  return (
    <div className="flex h-14 min-w-0 flex-1 items-center gap-2 px-2">
      {full && <IconButton icon={ArrowLeftIcon} label="Voltar ao canal" data-topic-exit="" onClick={leave} />}
      <h2 className="min-w-0 flex-1 truncate pl-2 text-ds-md font-semibold text-strong">Tópico</h2>
      {!full && <CloseButton label="Fechar painel do tópico" data-topic-exit="" onClick={leave} />}
    </div>
  )
}

/** O cabeçalho do tópico. */
export function TopicBar({ open, full }: { open: OpenTopic; full: boolean }): React.JSX.Element {
  if (!open.topic) return <PendingHeader full={full} back={open.channelPath} />
  return <TopicHeader topic={open.topic} forum={open.forum} full={full} />
}

/** As mensagens do tópico, o esqueleto enquanto ele não chega ou o erro com "tentar de novo". */
function TopicBody({ open }: { open: OpenTopic }): React.JSX.Element {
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

/**
 * O tópico na tela: na coluna da direita, de cima a baixo e com o cabeçalho, ou
 * no lugar do canal, com o cabeçalho na barra de cima (TopicBar). O chat fica na
 * mesma posição da árvore nos dois casos.
 */
export function TopicPane({ open, full }: { open: OpenTopic; full: boolean }): React.JSX.Element {
  return (
    <section
      aria-label={open.topic?.name ?? 'Tópico'}
      className={`flex min-h-0 flex-col ${
        full ? 'min-w-0 flex-1' : 'w-[clamp(20rem,36vw,34rem)] shrink-0 border-l border-subtle bg-primary'
      }`}
    >
      {!full && (
        <header className="flex shrink-0 border-b border-subtle">
          <TopicBar open={open} full={false} />
        </header>
      )}
      <TopicBody open={open} />
    </section>
  )
}
