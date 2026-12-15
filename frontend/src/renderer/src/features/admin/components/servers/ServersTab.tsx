import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useServerSearch } from '../../hooks/useServers'
import { MasterDetail } from '../MasterDetail'
import { PagedResults } from '../PagedResults'
import { SearchField } from '../SearchField'
import { ServerDetailPanel } from './ServerDetailPanel'
import { ServerList } from './ServerList'

/** Aba Servidores: busca e o detalhe (só leitura) do aberto (?servidor=<id>). */
export default function ServersTab(): React.JSX.Element {
  const [q, setQ] = useState('')
  const [params, setParams] = useSearchParams()
  const open = params.get('servidor')
  const { list, loadMore, reload } = useServerSearch(q)
  const select = (id: string | null): void => setParams(id ? { servidor: id } : {})
  return (
    <MasterDetail
      empty="Escolha um servidor para ver o detalhe."
      onBack={() => select(null)}
      detail={open ? <ServerDetailPanel key={open} id={open} /> : null}
      list={
        <>
          <SearchField value={q} onChange={setQ} placeholder="Nome do servidor, dono ou id" />
          <PagedResults
            list={list}
            empty="Nenhum servidor encontrado."
            onRetry={reload}
            onMore={loadMore}
          >
            <ServerList servers={list.items} selected={open} onOpen={select} />
          </PagedResults>
        </>
      }
    />
  )
}
