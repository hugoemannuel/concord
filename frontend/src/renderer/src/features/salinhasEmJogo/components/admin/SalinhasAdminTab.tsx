import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Button from '../../../../shared/ui/Button'
import { RefreshIcon } from '../../../../shared/ui/icons'
import { SearchField } from '../../../../shared/ui/SearchField'
import { LoadError, Loading } from '../../../admin/components/LoadNotice'
import { LoadMore } from '../../../admin/components/LoadMore'
import { MasterDetail } from '../../../admin/components/MasterDetail'
import { useAdminSalinhasList } from '../../hooks/useAdminSalinhas'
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
        open ? (
          <AdminMatchDetailPanel
            key={open}
            id={open}
            onCancelled={list.markCancelled}
            onDeleted={onDeleted}
          />
        ) : null
      }
      list={
        <>
          <SearchField value={q} onChange={setQ} placeholder="Jogo, recado, servidor ou @usuario" />
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filtrar por situação"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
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
              onChange={(e) => setKindFilter(e.target.value)}
              className={SELECT_CLS}
            >
              <option value="">Todos os tipos</option>
              <option value="vagas">Vagas</option>
              <option value="duelo">Duelo</option>
            </select>
            <Button variant="ghost" size="sm" icon={RefreshIcon} onClick={list.reload}>
              Atualizar
            </Button>
          </div>
          {list.status === 'loading' && <Loading />}
          {list.status === 'error' && (
            <LoadError text="Não foi possível carregar as partidas." onRetry={list.reload} />
          )}
          {list.status === 'ready' && list.items.length === 0 && (
            <p className="rounded-lg bg-surface p-3 text-ds-sm text-muted">
              Nenhuma partida encontrada.
            </p>
          )}
          {list.status === 'ready' && list.items.length > 0 && (
            <>
              <AdminMatchList matches={list.items} selected={open} onOpen={openDetail} />
              <LoadMore
                status={list.loadingMore ? 'more' : 'ready'}
                hasMore={list.hasMore}
                onMore={list.loadMore}
              />
            </>
          )}
        </>
      }
    />
  )
}
