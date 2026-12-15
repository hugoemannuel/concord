import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useUserSearch } from '../../hooks/useUsers'
import { MasterDetail } from '../MasterDetail'
import { PagedResults } from '../PagedResults'
import { SearchField } from '../SearchField'
import { UserDetailPanel } from './UserDetailPanel'
import { UserList } from './UserList'

/** Aba Usuários: busca de contas e o detalhe da aberta (?conta=<id>). */
export default function UsersTab(): React.JSX.Element {
  const [q, setQ] = useState('')
  const [params, setParams] = useSearchParams()
  const open = params.get('conta')
  const { list, loadMore, reload } = useUserSearch(q)
  const select = (id: string | null): void => setParams(id ? { conta: id } : {})
  return (
    <MasterDetail
      empty="Escolha uma conta para ver o detalhe."
      onBack={() => select(null)}
      detail={open ? <UserDetailPanel key={open} id={open} /> : null}
      list={
        <>
          <SearchField value={q} onChange={setQ} placeholder="Nome, @usuário, e-mail ou id" />
          <PagedResults
            list={list}
            empty="Nenhuma conta encontrada."
            onRetry={reload}
            onMore={loadMore}
          >
            <UserList users={list.items} selected={open} onOpen={select} />
          </PagedResults>
        </>
      }
    />
  )
}
