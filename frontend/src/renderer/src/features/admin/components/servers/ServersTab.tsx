import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { ServerRow } from '../../api/admin'
import { useServerSearch } from '../../hooks/useServers'
import { serverRowId } from '../../lib/rowIds'
import { serverRowAfterPatch } from '../../lib/serverActions'
import { MasterDetail } from '../MasterDetail'
import { PagedResults } from '../PagedResults'
import { SearchField } from '../../../../shared/ui/SearchField'
import { ServerDetailPanel } from './ServerDetailPanel'
import { ServerList } from './ServerList'

/** Aba Servidores: busca e detalhe com ações do aberto (?servidor=<id>). */
export default function ServersTab(): React.JSX.Element {
  const [q, setQ] = useState('')
  const [params, setParams] = useSearchParams()
  const open = params.get('servidor')
  const { list, loadMore, reload, patch, remove } = useServerSearch(q)
  // Abrir empilha (o voltar do navegador fecha); o "Voltar" troca, para o voltar
  // do navegador/Android não reabrir o detalhe.
  const openDetail = (id: string): void => setParams({ servidor: id })
  const back = (): void => setParams({}, { replace: true })
  const onRowPatch = (changes: Partial<ServerRow>): void =>
    patch((row) => (row.id === open ? serverRowAfterPatch(row, changes) : row))
  const onDeleted = (): void => {
    if (open) remove(open)
    back()
  }
  return (
    <MasterDetail
      empty="Escolha um servidor para ver o detalhe."
      onBack={back}
      openRowId={open ? serverRowId(open) : null}
      detail={
        open ? (
          <ServerDetailPanel key={open} id={open} onRowPatch={onRowPatch} onDeleted={onDeleted} />
        ) : null
      }
      list={
        <>
          <SearchField value={q} onChange={setQ} placeholder="Nome do servidor, dono ou id" />
          <PagedResults
            list={list}
            empty="Nenhum servidor encontrado."
            onRetry={reload}
            onMore={loadMore}
          >
            <ServerList servers={list.items} selected={open} onOpen={openDetail} />
          </PagedResults>
        </>
      }
    />
  )
}
