import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Avatar } from '../../../../shared/ui/Avatar'
import { LinkRow } from '../../../team/components/kit/Blocks'
import { SearchField } from '../../../team/components/kit/Fields'
import { PagedList } from '../../../team/components/kit/PagedList'
import { serverRoute } from '../../../team/lib/teamArea'
import type { ServerRow } from '../../api/admin'
import { useServerSearch } from '../../hooks/useServers'
import { levelLabel } from '../../lib/accounts'
import { dateLabel, plural } from '../../lib/format'

const summary = (s: ServerRow): string =>
  [`@${s.owner.username}`, plural(s.members, 'membro', 'membros'), levelLabel(s.level), `criado em ${dateLabel(s.created_at)}`].filter(Boolean).join(' · ')

/** Aba Servidores: a busca; tocar abre o detalhe (só leitura) por cima. */
export function ServersTab() {
  const router = useRouter()
  const [q, setQ] = useState('')
  const { list, loadMore, reload } = useServerSearch(q)
  return (
    <>
      <SearchField value={q} onChange={setQ} placeholder="Nome do servidor, dono ou id" />
      <PagedList
        list={list}
        empty="Nenhum servidor encontrado."
        onRetry={reload}
        onMore={loadMore}
        renderItem={(s) => <LinkRow title={s.name} detail={summary(s)} left={<Avatar name={s.name} uri={s.icon_url} size={40} square />} onPress={() => router.push(serverRoute(s.id))} />}
      />
    </>
  )
}
