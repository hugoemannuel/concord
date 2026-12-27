import type { ReactNode } from 'react'
import Avatar from '../../../shared/ui/Avatar'
import { EyeOffIcon } from '../../../shared/ui/icons'
import type { PresenceStatus } from '../../friends/lib/presenceStatus'
import StyledName from '../../profile/components/StyledName'
import { profileCardHandler } from '../../profile/store/profileCardStore'
import { HIDDEN_PERSON_NAME } from '../../rankprivacy/lib/rankPrivacy'
import type { RankingEntry } from '../api/ranking'
import { cardContact } from '../lib/ranking'

export const personDisplayName = (entry: RankingEntry): string =>
  entry.display_name || entry.username

/** A linha ou cartão da pessoa: botão que abre o cartão de perfil; a Pessoa oculta não abre nada. */
export function PersonTarget({
  entry,
  className,
  label,
  overlay = false,
  children
}: {
  entry: RankingEntry
  className: string
  label?: string
  overlay?: boolean
  children?: ReactNode
}): React.JSX.Element | null {
  if (entry.hidden) return overlay ? null : <div className={className}>{children}</div>
  const contact = cardContact(entry)
  return (
    <button
      type="button"
      aria-label={label}
      onClick={profileCardHandler(
        entry.user_id,
        personDisplayName(entry),
        contact.username,
        'top',
        contact.relationship
      )}
      className={`cursor-pointer transition-colors hover:bg-fg/5 focus-ring ${className}`}
    >
      {children}
    </button>
  )
}

export function PersonAvatar({
  entry,
  size,
  status,
  cutoutColor,
  active
}: {
  entry: RankingEntry
  size: number
  status?: PresenceStatus | null
  cutoutColor?: string
  active?: boolean
}): React.JSX.Element {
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
  return (
    <Avatar
      userId={entry.user_id}
      name={personDisplayName(entry)}
      avatarUrl={entry.avatar_url}
      decorationUrl={entry.avatar_decoration_url}
      size={size}
      status={status}
      cutoutColor={cutoutColor}
      active={active}
    />
  )
}

export function PersonName({ entry }: { entry: RankingEntry }): React.JSX.Element {
  if (entry.hidden) return <span className="italic text-secondary">{HIDDEN_PERSON_NAME}</span>
  return <StyledName name={personDisplayName(entry)} userId={entry.user_id} style={entry.name_style} />
}
