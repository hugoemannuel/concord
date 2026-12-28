import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Avatar } from '../../../../shared/ui/Avatar'
import { LinkRow, Tags } from '../../../team/components/kit/Blocks'
import { SearchField } from '../../../team/components/kit/Fields'
import { PagedList } from '../../../team/components/kit/PagedList'
import { serverRoute } from '../../../team/lib/teamArea'
import type { ServerRow } from '../../api/admin'
import { useServerSearch } from '../../hooks/useServers'
import { levelLabel } from '../../lib/accounts'
import { dateLabel, plural } from '../../lib/format'
import { serverMarkers, serverRowAfterPatch } from '../../lib/serverActions'
import { useServerChangesStore } from '../../store/serverChangesStore'

const summary = (s: ServerRow): string =>
  [`@${s.owner.username}`, plural(s.members, 'membro', 'membros'), levelLabel(s.level), `criado em ${dateLabel(s.created_at)}`].filter(Boolean).join(' · ')

/** Aba Servidores: a busca; tocar abre o detalhe por cima. */
export function ServersTab() {
  const router = useRouter()
  const [q, setQ] = useState('')
  const { list, loadMore, reload, patch, remove } = useServerSearch(q)
  const changed = useServerChangesStore((s) => s.last)
  useEffect(() => {
    if (!changed) return
    const { id, patch: changes } = changed
    if (changes) patch((row) => (row.id === id ? serverRowAfterPatch(row, changes) : row))
    else remove(id)
  }, [changed, patch, remove])
  return (
    <>
      <SearchField value={q} onChange={setQ} placeholder="Nome do servidor, dono ou id" />
      <PagedList
        list={list}
        empty="Nenhum servidor encontrado."
        onRetry={reload}
        onMore={loadMore}
        renderItem={(s) => (
          <LinkRow
            title={s.name}
            detail={summary(s)}
            left={<Avatar name={s.name} uri={s.icon_url} size={40} square />}
            extra={<Tags items={serverMarkers(s)} />}
            onPress={() => router.push(serverRoute(s.id))}
          />
        )}
      />
    </>
  )
}
