import type { ReactNode } from 'react'
import StyledName from '../StyledName'
import type { CardProfile } from '../ProfileCardBody'
import type { CardSpot } from '../../lib/cardSpots'
import EditableSpot from './EditableSpot'
import UserServerTag from '../../../serverprofile/components/ServerTagChip'

/** O nome em destaque: o apelido que dei, o do servidor ou o nome de exibição estilizado. */
function NameLine({
  profile,
  you,
  onOpenProfile
}: {
  profile: CardProfile
  you: boolean
  onOpenProfile?: () => void
}): React.JSX.Element {
  const nickname = profile.friend_nickname || profile.nickname
  const content = (
    <>
      {nickname ? (
        <StyledName name={nickname} userId={profile.id} style={null} />
      ) : (
        <StyledName
          name={profile.display_name || ' '}
          userId={profile.id}
          style={profile.name_style}
        />
      )}
      {you && <span className="ml-1.5 text-ds-xs font-medium text-muted">(você)</span>}
    </>
  )
  if (onOpenProfile) {
    return (
      <p className="truncate text-ds-lg font-bold text-strong">
        <button
          type="button"
          onClick={onOpenProfile}
          className="focus-ring max-w-full cursor-pointer truncate rounded text-left hover:underline"
        >
          {content}
        </button>
      </p>
    )
  }
  return <p className="truncate text-ds-lg font-bold text-strong">{content}</p>
}

/** Com apelido em destaque, quem é de verdade: o nome e, no servidor, o apelido de lá. */
function RealName({ profile }: { profile: CardProfile }): React.JSX.Element | null {
  const { friend_nickname: friend, nickname: server } = profile
  if (!friend && !server) return null
  return (
    <p
      className="truncate text-ds-sm font-semibold text-normal"
      title={friend ? 'Nome de exibição' : 'Nome de exibição (fora deste servidor)'}
    >
      <StyledName name={profile.display_name} userId={profile.id} style={profile.name_style} />
      {friend && server && (
        <span className="font-normal text-muted"> · {server} neste servidor</span>
      )}
    </p>
  )
}

/** Pronomes; no editor, sem pronomes, o convite para adicionar. */
function Pronouns({ value, placeholder }: { value?: string; placeholder?: string }): React.JSX.Element | null {
  if (value) return <span className="text-muted">{value}</span>
  return placeholder ? <span className="italic text-faint">{placeholder}</span> : null
}

/** "usuario • pronomes", o selo BOT e as badges. */
function SubLine({
  profile,
  badges,
  placeholder
}: {
  profile: CardProfile
  badges?: ReactNode
  /** No editor: o que aparece sem pronomes. */
  placeholder?: string
}): React.JSX.Element | null {
  const { username } = profile
  const pronouns = profile.pronouns || placeholder
  if (!username && !pronouns && !badges) return null
  return (
    <div className="flex min-w-0 items-center gap-2">
      <p className="min-w-0 truncate text-ds-sm text-secondary">
        {username && <span>{username}</span>}
        {username && pronouns && <span className="text-faint"> · </span>}
        <Pronouns value={profile.pronouns} placeholder={placeholder} />
      </p>
      {profile.is_bot && (
        <span className="shrink-0 rounded bg-brand px-1.5 py-px text-ds-xxs font-bold uppercase leading-tight text-white">
          Bot
        </span>
      )}
      {badges}
    </div>
  )
}

/** Nome, nome de verdade (quando há apelido) e a linha do @. */
export default function CardNames({
  profile,
  you,
  badges,
  onEdit,
  onOpenProfile,
  pronounsPlaceholder
}: {
  profile: CardProfile
  /** Mostra "(você)" ao lado do nome. */
  you: boolean
  badges?: ReactNode
  /** Prévia do editor: o nome e a linha dos pronomes abrem o modal deles. */
  onEdit?: (spot: CardSpot) => void
  /** No cartão flutuante: clicar no nome abre a tela de perfil completo. */
  onOpenProfile?: () => void
  pronounsPlaceholder?: string
}): React.JSX.Element {
  return (
    <div className="name-full mt-2">
      <EditableSpot spot="name" onEdit={onEdit}>
        <NameLine profile={profile} you={you} onOpenProfile={onEdit ? undefined : onOpenProfile} />
      </EditableSpot>
      <RealName profile={profile} />
      <EditableSpot spot="pronouns" onEdit={onEdit}>
        <SubLine profile={profile} badges={badges} placeholder={pronounsPlaceholder} />
      </EditableSpot>
      <UserServerTag userId={profile.id} className="mt-1" />
    </div>
  )
}
