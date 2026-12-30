import { Link } from 'react-router-dom'
import { copyText } from '../../../../shared/lib/clipboard'
import Avatar from '../../../../shared/ui/Avatar'
import IconButton from '../../../../shared/ui/IconButton'
import { CopyIcon } from '../../../../shared/ui/icons'
import type { UserDetail } from '../../api/admin'
import {
  badgeLabel,
  deviceText,
  emailStatus,
  moreServers,
  personName,
  situation
} from '../../lib/accounts'
import { serverLink } from '../../lib/adminRoute'
import { dateLabel } from '../../lib/format'
import { profileTextEntries } from '../../lib/userModeration'
import { DetailHeading } from '../DetailHeading'
import { DetailList, DetailRow } from '../DetailList'

const yesNo = (v: boolean): string => (v ? 'Sim' : 'Não')

/** Os campos da conta (o único lugar do painel com o e-mail). */
export function UserDetailView({ user, now }: { user: UserDetail; now: Date }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={personName(user)} avatarUrl={user.avatar_url} size={48} animate="never" />
        <div className="flex min-w-0 flex-col">
          <DetailHeading>{personName(user)}</DetailHeading>
          <p className="truncate text-ds-sm text-muted">@{user.username}</p>
        </div>
      </div>
      <DetailList>
        <DetailRow label="Id">
          <span className="inline-flex max-w-full items-center gap-1">
            <code className="break-all text-ds-xs">{user.id}</code>
            <IconButton
              icon={CopyIcon}
              label="Copiar id"
              size="lg"
              onClick={() => void copyText(user.id)}
            />
          </span>
        </DetailRow>
        <DetailRow label="E-mail">
          {user.email || 'sem e-mail'} ({emailStatus(user)})
        </DetailRow>
        <DetailRow label="Criada em">{dateLabel(user.created_at)}</DetailRow>
        <DetailRow label="Situação">{situation(user)}</DetailRow>
        <DetailRow label="Online agora">{yesNo(user.online)}</DetailRow>
        <DetailRow label="Do time">{yesNo(user.team)}</DetailRow>
        <DetailRow label="Moderador global">{yesNo(Boolean(user.moderator))}</DetailRow>
        <DetailRow label="Fundador">{yesNo(user.founder)}</DetailRow>
        <DetailRow label="Último acesso">{deviceText(user.last_device, now)}</DetailRow>
        <DetailRow label="Servidores">
          <UserServers user={user} />
        </DetailRow>
        <DetailRow label="Badges">
          {user.badges?.length ? user.badges.map(badgeLabel).join(', ') : 'Nenhuma'}
        </DetailRow>
        {profileTextEntries(user.profile).map((entry) => (
          <DetailRow key={entry.label} label={entry.label}>
            {entry.value}
          </DetailRow>
        ))}
      </DetailList>
    </div>
  )
}

function UserServers({ user }: { user: UserDetail }): React.JSX.Element {
  const more = moreServers(user)
  if (!user.servers?.length) return <>Nenhum</>
  return (
    <ul className="flex flex-col gap-1">
      {user.servers.map((s) => (
        <li key={s.id}>
          <Link to={serverLink(s.id)} className="focus-ring rounded text-brand hover:underline">
            {s.name}
          </Link>
          {s.owner && <span className="text-muted"> · dono</span>}
        </li>
      ))}
      {more && <li className="text-muted">{more}</li>}
    </ul>
  )
}
