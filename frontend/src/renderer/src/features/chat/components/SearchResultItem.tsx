import { formatMessageDateTime } from '../lib/messageDateTime'
import type { SearchResult } from '../api/search'
import { highlightParts } from '../lib/messageSearch'
import { messagePreviewParts } from '../lib/polls'
import { stripMarkdown } from '../lib/markdown/stripMarkdown'
import { serverDisplayName } from '../../servers/lib/serverNames'
import { useServerMemberPaint } from '../../servers/hooks/useServerNames'
import StyledName from '../../profile/components/StyledName'
import Avatar from '../../../shared/ui/Avatar'
import { HashIcon, TopicIcon } from '../../../shared/ui/icons'
import PreviewText from './PreviewText'

function formatDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return formatMessageDateTime(iso)
}

/** Texto do resultado com os termos marcados; sem texto, a prévia (enquete, anexo…). */
function ResultBody({ result, terms }: { result: SearchResult; terms: string[] }): React.JSX.Element {
  if (!result.content) return <PreviewText preview={messagePreviewParts(result)} />
  return (
    <>
      {highlightParts(stripMarkdown(result.content), terms).map((p, i) =>
        p.match ? (
          <mark key={i} className="rounded bg-warning/30 px-0.5 text-warning">
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        )
      )}
    </>
  )
}

/** Com texto, o que mais a mensagem tem (enquete, anexo…) vem embaixo. */
function ResultExtra({ result }: { result: SearchResult }): React.JSX.Element | null {
  if (!result.content) return null
  const extra = messagePreviewParts({ ...result, content: '' })
  if (!extra.text) return null
  return (
    <span className="mt-1 flex text-ds-xs text-muted">
      <PreviewText preview={extra} />
    </span>
  )
}


/** Um resultado da busca: canal, autor, hora e o texto com os termos marcados. */
export default function SearchResultItem({
  result,
  terms,
  serverId,
  nickname,
  onOpen
}: {
  result: SearchResult
  terms: string[]
  serverId?: string
  nickname?: string
  onOpen: () => void
}): React.JSX.Element {
  const name = serverDisplayName({ nickname }, result.author, 'Usuário')
  const paint = useServerMemberPaint(serverId, result.author_id)

  return (
    <button
      type="button"
      onClick={onOpen}
      title="Ir para a mensagem"
      className="group w-full cursor-pointer rounded-lg border border-subtle bg-floating p-3 text-left transition hover:border-normal hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand"
    >
      {result.channel_name && (
        <span className="mb-1.5 flex items-center gap-1 text-ds-xs font-semibold text-muted">
          {result.topic_parent_id ? <TopicIcon size={12} /> : <HashIcon size={12} />}
          {result.channel_name}
        </span>
      )}
      <span className="flex items-start gap-2.5">
        <Avatar
          userId={result.author_id}
          name={name}
          avatarUrl={result.author?.avatar_url}
          decorationUrl={result.author?.avatar_decoration_url}
          size={32}
        />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span
              style={paint && { color: paint.color }}
              className={`truncate text-ds-sm font-semibold ${paint ? '' : 'text-strong'}`}
            >
              <StyledName name={name} style={null} rolePaint={paint} />
            </span>
            <time dateTime={result.created_at} className="shrink-0 text-ds-xs text-faint">
              {formatDateTime(result.created_at)}
            </time>
          </span>
          <span className="mt-0.5 line-clamp-6 block whitespace-pre-wrap break-words text-ds-sm text-normal">
            <ResultBody result={result} terms={terms} />
          </span>
          <ResultExtra result={result} />
        </span>
      </span>
    </button>
  )
}
