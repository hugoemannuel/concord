import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Avatar } from '../../../../shared/ui/Avatar'
import { LinkRow, Tags } from '../../../team/components/kit/Blocks'
import { SearchField } from '../../../team/components/kit/Fields'
import { PagedList } from '../../../team/components/kit/PagedList'
import { accountRoute } from '../../../team/lib/teamArea'
import { useUserSearch } from '../../hooks/useUsers'
import { personName, userMarkers } from '../../lib/accounts'
import { dateLabel } from '../../lib/format'
import { rowAfterAction } from '../../lib/userActions'
import { useAccountChangesStore } from '../../store/accountChangesStore'

/** Aba Usuários: a busca de contas; tocar abre o detalhe por cima. */
export function UsersTab() {
  const router = useRouter()
  const [q, setQ] = useState('')
  const { list, loadMore, reload, patch } = useUserSearch(q)
  const changed = useAccountChangesStore((s) => s.last)
  useEffect(() => {
    if (changed) patch((row) => (row.id === changed.id ? rowAfterAction(row, changed.kind) : row))
  }, [changed, patch])

  return (
    <>
      <SearchField value={q} onChange={setQ} placeholder="Nome, @usuário, e-mail ou id" />
      <PagedList
        list={list}
        empty="Nenhuma conta encontrada."
        onRetry={reload}
        onMore={loadMore}
        renderItem={(u) => (
          <LinkRow
            title={personName(u)}
            detail={`@${u.username} · criada em ${dateLabel(u.created_at)}`}
            left={<Avatar name={personName(u)} uri={u.avatar_url} size={40} />}
            extra={<Tags items={userMarkers(u)} />}
            onPress={() => router.push(accountRoute(u.id))}
          />
        )}
      />
    </>
  )
}
