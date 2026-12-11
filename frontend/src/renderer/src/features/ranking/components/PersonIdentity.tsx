import type { ReactNode } from 'react'
import Avatar from '../../../shared/ui/Avatar'
import { EyeOffIcon } from '../../../shared/ui/icons'
import StyledName from '../../profile/components/StyledName'
import { profileCardHandler } from '../../profile/store/profileCardStore'
import { HIDDEN_PERSON_NAME } from '../../rankprivacy/lib/rankPrivacy'
import type { RankingEntry } from '../api/ranking'
import { cardContact } from '../lib/ranking'

const nameOf = (entry: RankingEntry): string => entry.display_name || entry.username

/** A linha da pessoa: botão que abre o cartão de perfil; a Pessoa oculta não abre nada. */
export function PersonTarget({ entry, className, children }: { entry: RankingEntry; className: string; children: ReactNode }): React.JSX.Element {
  if (entry.hidden) return <div className={className}>{children}</div>
  const contact = cardContact(entry)
  return (
    <button
      type="button"
      onClick={profileCardHandler(entry.user_id, nameOf(entry), contact.username, 'top', contact.relationship)}
      className={`cursor-pointer transition-colors hover:bg-fg/5 focus-ring ${className}`}
    >
      {children}
    </button>
  )
}

export function PersonAvatar({ entry, size }: { entry: RankingEntry; size: number }): React.JSX.Element {
  if (entry.hidden) {
    return (
      <span
        aria-hidden="true"
        className="flex shrink-0 items-center justify-center rounded-full bg-accent text-muted"
        style={{ width: size, height: size }}
      >
        <EyeOffIcon className="size-[45%]" />
      </span>
    )
  }
  return <Avatar userId={entry.user_id} name={nameOf(entry)} avatarUrl={entry.avatar_url} decorationUrl={entry.avatar_decoration_url} size={size} />
}

export function PersonName({ entry }: { entry: RankingEntry }): React.JSX.Element {
  if (entry.hidden) return <span className="italic text-secondary">{HIDDEN_PERSON_NAME}</span>
  return <StyledName name={nameOf(entry)} userId={entry.user_id} style={entry.name_style} />
}
