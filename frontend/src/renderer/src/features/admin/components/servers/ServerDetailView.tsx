import { Link } from 'react-router-dom'
import Avatar from '../../../../shared/ui/Avatar'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import ServerIcon from '../../../../shared/ui/ServerIcon'
import type { ServerDetail } from '../../api/admin'
import { channelTypeLabel, levelLabel, personName } from '../../lib/accounts'
import { userLink } from '../../lib/adminRoute'
import { countLabel, dateLabel } from '../../lib/format'
import {
  serverMarkers,
  serverProfileTextEntries,
  serverSituation
} from '../../lib/serverActions'
import { DetailHeading } from '../DetailHeading'
import { DetailList, DetailRow } from '../DetailList'
import { Markers } from '../Markers'

const linkClass = 'focus-ring rounded text-brand hover:underline'

function inviteLinksLabel(server: ServerDetail): string {
  const count = countLabel(server.active_invite_links ?? 0)
  return server.has_invite_name ? `${count} (com link próprio)` : count
}

/** O detalhe do servidor: dono, situação, convites, perfil, canais e membros (até 100). */
export function ServerDetailView({ server }: { server: ServerDetail }): React.JSX.Element {
  const members = server.members_list ?? []
  const channels = server.channels ?? []
  const reason = server.suspended_at ? server.suspended_reason?.trim() : ''
  return (
    <div className="flex flex-col gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <ServerIcon name={server.name} iconUrl={server.icon_url} size="lg" />
        <div className="flex min-w-0 flex-col gap-1">
          <DetailHeading>{server.name}</DetailHeading>
          <code className="break-all text-ds-xs text-muted">{server.id}</code>
          <Markers items={serverMarkers(server)} />
        </div>
      </div>
      <DetailList>
        <DetailRow label="Dono">
          <Link to={userLink(server.owner.id)} className={linkClass}>
            {personName(server.owner)} (@{server.owner.username})
          </Link>
        </DetailRow>
        <DetailRow label="Situação">{serverSituation(server)}</DetailRow>
        {reason && (
          <DetailRow label="Motivo da suspensão">
            <span className="break-words">{reason}</span>
          </DetailRow>
        )}
        <DetailRow label="Criado em">{dateLabel(server.created_at)}</DetailRow>
        <DetailRow label="Nível">{levelLabel(server.level) ?? 'Sem nível'}</DetailRow>
        <DetailRow label="Membros">{countLabel(server.members)}</DetailRow>
        <DetailRow label="Convites pendentes">{countLabel(server.invites_pending)}</DetailRow>
        <DetailRow label="Link de convite">{server.has_invite_link ? 'Tem' : 'Não tem'}</DetailRow>
        <DetailRow label="Links ativos">{inviteLinksLabel(server)}</DetailRow>
        {serverProfileTextEntries(server.profile).map((entry) => (
          <DetailRow key={entry.label} label={entry.label}>
            <span className="break-words">{entry.value}</span>
          </DetailRow>
        ))}
      </DetailList>
      <section aria-labelledby="admin-canais" className="flex flex-col gap-2">
        <SectionHeader as="h3" id="admin-canais" count={channels.length}>
          Canais
        </SectionHeader>
        <ul className="flex flex-col gap-1 text-ds-sm">
          {channels.map((c) => (
            <li key={c.id} className="min-w-0 break-words text-normal">
              {c.name} <span className="text-muted">· {channelTypeLabel(c.type)}</span>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="admin-membros" className="flex flex-col gap-2">
        <SectionHeader as="h3" id="admin-membros" count={members.length}>
          Membros
        </SectionHeader>
        <ul className="flex flex-col gap-1">
          {members.map((m) => (
            <li key={m.id}>
              <Link
                to={userLink(m.id)}
                className="focus-ring flex min-h-10 items-center gap-2 rounded-md p-1 hover:bg-fg/5"
              >
                <Avatar name={personName(m)} avatarUrl={m.avatar_url} size={28} animate="never" />
                <span className="min-w-0 flex-1 truncate text-ds-sm text-normal">
                  {personName(m)} <span className="text-muted">@{m.username}</span>
                </span>
                <span className="shrink-0 text-ds-xs text-muted">
                  entrou em {dateLabel(m.joined_at)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {server.members > members.length && (
          <p className="text-ds-xs text-muted">Mostrando os {members.length} primeiros.</p>
        )}
      </section>
    </div>
  )
}
