import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { UserRow } from '../../api/admin'
import { useUserSearch } from '../../hooks/useUsers'
import { rowAfterAction, type UserActionKind } from '../../lib/userActions'
import { rowAfterEdit } from '../../lib/userModeration'
import { userRowId } from '../../lib/rowIds'
import { MasterDetail } from '../MasterDetail'
import { PagedResults } from '../PagedResults'
import { SearchField } from '../../../../shared/ui/SearchField'
import { UserDetailPanel } from './UserDetailPanel'
import { UserList } from './UserList'

/** Aba Usuários: busca de contas e o detalhe da aberta (?conta=<id>). */
export default function UsersTab(): React.JSX.Element {
  const [q, setQ] = useState('')
  const [params, setParams] = useSearchParams()
  const open = params.get('conta')
  const { list, loadMore, reload, patch } = useUserSearch(q)
  // Abrir empilha (o voltar do navegador fecha); o "Voltar" troca, para o voltar
  // do navegador/Android não reabrir o detalhe.
  const openDetail = (id: string): void => setParams({ conta: id })
  const back = (): void => setParams({}, { replace: true })
  const onAction = (kind: UserActionKind): void =>
    patch((row) => (row.id === open ? rowAfterAction(row, kind) : row))
  const onRowPatch = (changes: Partial<UserRow>): void =>
    patch((row) => (row.id === open ? rowAfterEdit(row, changes) : row))
  return (
    <MasterDetail
      empty="Escolha uma conta para ver o detalhe."
      onBack={back}
      openRowId={open ? userRowId(open) : null}
      detail={
        open ? (
          <UserDetailPanel key={open} id={open} onAction={onAction} onRowPatch={onRowPatch} />
        ) : null
      }
      list={
        <>
          <SearchField value={q} onChange={setQ} placeholder="Nome, @usuário, e-mail ou id" />
          <PagedResults
            list={list}
            empty="Nenhuma conta encontrada."
            onRetry={reload}
            onMore={loadMore}
          >
            <UserList users={list.items} selected={open} onOpen={openDetail} />
          </PagedResults>
        </>
      }
    />
  )
}
