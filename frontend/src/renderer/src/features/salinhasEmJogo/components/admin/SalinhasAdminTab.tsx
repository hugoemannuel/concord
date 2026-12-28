import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Button from '../../../../shared/ui/Button'
import { RefreshIcon } from '../../../../shared/ui/icons'
import { SearchField } from '../../../../shared/ui/SearchField'
import { LoadError, Loading } from '../../../admin/components/LoadNotice'
import { LoadMore } from '../../../admin/components/LoadMore'
import { MasterDetail } from '../../../admin/components/MasterDetail'
import { useAdminSalinhasList, type UseAdminSalinhasList } from '../../hooks/useAdminSalinhas'
import { AdminMatchDetailPanel } from './AdminMatchDetail'
import { AdminMatchList, matchRowId } from './AdminMatchList'

const SELECT_CLS =
  'focus-ring min-h-9 rounded-lg border border-default bg-surface px-2.5 text-ds-sm text-normal'

/** Aba Salinhas em Jogo do painel do time (/admin/salinhas). */
export default function SalinhasAdminTab(): React.JSX.Element {
  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [kindFilter, setKindFilter] = useState('')
  const [params, setParams] = useSearchParams()
  const open = params.get('partida')
  const list = useAdminSalinhasList(q, statusFilter, kindFilter)

  const openDetail = (id: string): void => setParams({ partida: id })
  const back = (): void => setParams({}, { replace: true })
  const onDeleted = (id: string): void => {
    list.remove(id)
    back()
  }

  return (
    <MasterDetail
      empty="Escolha uma partida para ver os detalhes e moderar."
      onBack={back}
      openRowId={open ? matchRowId(open) : null}
      detail={
        <SelectedMatchDetail
          id={open}
          onCancelled={list.markCancelled}
          onDeleted={onDeleted}
        />
      }
      list={
        <>
          <AdminMatchFilters
            q={q}
            statusFilter={statusFilter}
            kindFilter={kindFilter}
            onQuery={setQ}
            onStatus={setStatusFilter}
            onKind={setKindFilter}
            onReload={list.reload}
          />
          <AdminMatchListBody list={list} selected={open} onOpen={openDetail} />
        </>
      }
    />
  )
}

function SelectedMatchDetail({
  id,
  onCancelled,
  onDeleted
}: {
  id: string | null
  onCancelled: (id: string) => void
  onDeleted: (id: string) => void
}): React.JSX.Element | null {
  if (!id) return null
  return (
    <AdminMatchDetailPanel key={id} id={id} onCancelled={onCancelled} onDeleted={onDeleted} />
  )
}

export function AdminMatchFilters({
  q,
  statusFilter,
  kindFilter,
  onQuery,
  onStatus,
  onKind,
  onReload
}: {
  q: string
  statusFilter: string
  kindFilter: string
  onQuery: (v: string) => void
  onStatus: (v: string) => void
  onKind: (v: string) => void
  onReload: () => void
}): React.JSX.Element {
  return (
    <>
      <SearchField value={q} onChange={onQuery} placeholder="Jogo, recado, servidor ou @usuario" />
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Filtrar por situação"
          value={statusFilter}
          onChange={(e) => onStatus(e.target.value)}
          className={SELECT_CLS}
        >
          <option value="">Todas situações</option>
          <option value="open">Abertas</option>
          <option value="cancelled">Canceladas</option>
          <option value="ended">Encerradas</option>
        </select>
        <select
          aria-label="Filtrar por tipo"
          value={kindFilter}
          onChange={(e) => onKind(e.target.value)}
          className={SELECT_CLS}
        >
          <option value="">Todos os tipos</option>
          <option value="vagas">Vagas</option>
          <option value="duelo">Duelo</option>
        </select>
        <Button variant="ghost" size="sm" icon={RefreshIcon} onClick={onReload}>
          Atualizar
        </Button>
      </div>
    </>
  )
}

export function AdminMatchListBody({
  list,
  selected,
  onOpen
}: {
  list: UseAdminSalinhasList
  selected: string | null
  onOpen: (id: string) => void
}): React.JSX.Element {
  if (list.status === 'loading') return <Loading />
  if (list.status === 'error') {
    return <LoadError text="Não foi possível carregar as partidas." onRetry={list.reload} />
  }
  return <AdminMatchListContent list={list} selected={selected} onOpen={onOpen} />
}

function AdminMatchListContent({
  list,
  selected,
  onOpen
}: {
  list: UseAdminSalinhasList
  selected: string | null
  onOpen: (id: string) => void
}): React.JSX.Element {
  if (list.items.length === 0) {
    return (
      <p className="rounded-lg bg-surface p-3 text-ds-sm text-muted">Nenhuma partida encontrada.</p>
    )
  }
  return (
    <>
      <AdminMatchList matches={list.items} selected={selected} onOpen={onOpen} />
      <LoadMore
        status={list.loadingMore ? 'more' : 'ready'}
        hasMore={list.hasMore}
        onMore={list.loadMore}
      />
    </>
  )
}
