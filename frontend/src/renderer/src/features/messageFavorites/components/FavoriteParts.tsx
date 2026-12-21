import type { FavoriteOriginLabel } from '../lib/favoriteTarget'
import type { Message } from '../../chat/api/messages'
import { useFriendNickname } from '../../personalNotes/hooks/useFriendNames'
import { serverDisplayName } from '../../servers/lib/serverNames'
import { formatMessageDateTime } from '../../chat/lib/messageDateTime'
import { messagePreviewParts } from '../../chat/lib/polls'
import PreviewText from '../../chat/components/PreviewText'
import Avatar from '../../../shared/ui/Avatar'
import { AtIcon, FriendsIcon, HashIcon } from '../../../shared/ui/icons'

// Peças do cartão de uma mensagem guardada: favoritas, lembretes e agendadas.

export const CARD = 'flex items-start gap-2 rounded-lg border border-subtle bg-floating p-2'

const ORIGIN_ICON = { channel: HashIcon, dm: AtIcon, group: FriendsIcon }

/** De onde é: "# geral · Servidor", "@ Fulano" ou o grupo. */
export function OriginLine({ origin }: { origin: FavoriteOriginLabel }): React.JSX.Element {
  const Icon = ORIGIN_ICON[origin.kind]
  return (
    <span className="flex min-w-0 items-center gap-1 text-ds-xs font-semibold text-muted">
      <Icon size={12} />
      <span className="truncate">
        {origin.title}
        {origin.detail && <span className="font-normal text-faint"> · {origin.detail}</span>}
      </span>
    </span>
  )
}

/** Texto (sem Markdown) em até 4 linhas; sem texto, o tipo numa linha (enquete, anexo…). */
function MessagePreview({ message }: { message: Message }): React.JSX.Element {
  const preview = messagePreviewParts(message)
  return preview.icon ? <PreviewText preview={preview} /> : <>{preview.text}</>
}

/** Autor, hora e a prévia do conteúdo (texto sem Markdown, ou o tipo: enquete, anexo…). */
export function MessageSummary({ message }: { message: Message }): React.JSX.Element {
  // Mensagem de canal: a pessoa aparece como no servidor, sem o apelido de amigo.
  const nickname = useFriendNickname(message.channel_id ? null : message.author_id)
  const name = serverDisplayName({ nickname }, message.author)
  return (
    <span className="mt-1.5 flex items-start gap-2.5">
      <Avatar
        userId={message.author_id}
        name={name}
        avatarUrl={message.author?.avatar_url}
        decorationUrl={message.author?.avatar_decoration_url}
        size={32}
      />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="truncate text-ds-sm font-semibold text-strong">{name}</span>
          <time dateTime={message.created_at} className="shrink-0 text-ds-xs text-faint">
            {formatMessageDateTime(message.created_at)}
          </time>
        </span>
        <span className="mt-0.5 line-clamp-4 block whitespace-pre-wrap break-words text-ds-sm text-normal">
          <MessagePreview message={message} />
        </span>
      </span>
    </span>
  )
}
