import { formatMessageDateTime } from '../lib/messageDateTime'
import type { Message } from '../api/messages'
import StyledName from '../../profile/components/StyledName'
import RoleIcon from '../../servers/components/RoleIcon'
import type { RoleIconView } from '../../servers/lib/memberLook'
import type { RolePaint } from '../../servers/lib/rolePaint'
import UserServerTag from '../../serverprofile/components/ServerTagChip'
import TTSBadge from '../../tts/components/TTSBadge'
import ExpiryMark from '../../disappearing/components/ExpiryMark'
import AuthorTag from '../../botMessages/components/AuthorTag'
import { authorTag } from '../../botMessages/lib/richMessage'
import { PinIcon } from '../../../shared/ui/icons'
import { MessageTime } from './MessageTime'

function formatEditedAt(iso: string): string {
  const when = formatMessageDateTime(iso)
  return `Editada em ${when}`
}

/** TTS, "(editada)" e "fixada" ao lado do nome (ou sozinhos, na linha agrupada). */
export function MessageBadges({ message }: { message: Message }): React.JSX.Element {
  return (
    <>
      <TTSBadge show={message.tts} />
      <ExpiryMark expiresAt={message.expires_at} />
      {message.edited_at && (
        <span className="text-ds-xs text-faint" title={formatEditedAt(message.edited_at)}>
          (editada)
        </span>
      )}
      {message.pinned_at && (
        <span
          className="flex items-center gap-0.5 text-ds-xs text-warning font-medium"
          title="Mensagem fixada"
        >
          <PinIcon className="h-3 w-3" />
          <span>fixada</span>
        </span>
      )}
    </>
  )
}

/** Nome (com apelido, cor e ícone do cargo), hora e selos; na linha agrupada só os selos. */
export default function MessageHeader({
  compact,
  message,
  name,
  nickname,
  paint,
  iconRole,
  onOpenProfile
}: {
  compact: boolean
  message: Message
  name: string
  nickname?: string | null
  /** Cor do cargo do autor no servidor. */
  paint?: RolePaint
  /** Cargo do autor com ícone. */
  iconRole?: RoleIconView
  /** Sem ele (webhook, que não tem perfil), o nome não é clicável. */
  onOpenProfile?: (e: React.MouseEvent<HTMLElement>) => void
}): React.JSX.Element | null {
  if (compact) {
    return message.tts || message.edited_at || message.pinned_at || message.expires_at ? (
      <div className="flex items-baseline gap-2">
        <MessageBadges message={message} />
      </div>
    ) : null
  }
  return (
    <div className="flex min-w-0 items-baseline gap-2">
      {/* Nome longo: corta com reticências (no celular ele quebrava centralizado). */}
      <button
        type="button"
        onClick={onOpenProfile}
        disabled={!onOpenProfile}
        style={paint && { color: paint.color }}
        className={`min-w-0 truncate text-left text-ds-chat font-medium enabled:cursor-pointer enabled:hover:underline ${
          paint ? '' : 'text-strong'
        }`}
      >
        <StyledName
          name={name}
          userId={message.author_id}
          style={nickname ? null : message.author?.name_style}
          rolePaint={paint}
        />
      </button>
      <AuthorTag tag={authorTag(message)} />
      <RoleIcon role={iconRole} className="self-center" />
      <UserServerTag userId={message.author_id} className="self-center" />
      <MessageTime
        iso={message.created_at}
        className="shrink-0 text-ds-xs font-medium text-faint"
      />
      <MessageBadges message={message} />
    </div>
  )
}
