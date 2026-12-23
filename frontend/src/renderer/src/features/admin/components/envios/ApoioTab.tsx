import { useState } from 'react'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import { StatTile, TileGrid } from '../../../../shared/ui/StatTile'
import { fetchApoioReport, type ApoioReport } from '../../api/envios/apoio'
import { useLoad } from '../../hooks/useLoad'
import { DEFAULT_SORT, nextSort, visibleSupporters } from '../../lib/envios/apoio'
import { formatBRL } from '../../../apoio/lib/apoio'
import { LoadError, Loading } from '../LoadNotice'
import { SearchField } from '../../../../shared/ui/SearchField'
import ApoioSupporters, { SortBar } from './ApoioSupporters'

const day = (iso: string): string =>
  new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })

function campaignLabel(r: ApoioReport): string {
  if (r.closed_at) return `Encerrada em ${day(r.closed_at)}`
  return r.ends_at ? `Aberta até ${day(r.ends_at)}` : 'Sem data de fim'
}

/** O relatório carregado: números, busca, ordem e a lista. */
export function ApoioReportView({ report }: { report: ApoioReport }): React.JSX.Element {
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState(DEFAULT_SORT)
  const list = visibleSupporters(report.supporters, query, sort)
  return (
    <>
      <TileGrid>
        <StatTile label="Arrecadado" value={formatBRL(report.total_cents)} />
        <StatTile label="Apoiadores" value={String(report.supporters.length)} />
        <StatTile label="Campanha" value={campaignLabel(report)} />
      </TileGrid>
      <section aria-labelledby="admin-apoiadores" className="flex flex-col gap-3">
        <SectionHeader as="h2" id="admin-apoiadores" count={report.supporters.length}>
          Apoiadores
        </SectionHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="sm:max-w-xs sm:flex-1">
            <SearchField value={query} onChange={setQuery} placeholder="Buscar por nome ou usuário" />
          </div>
          <SortBar sort={sort} onSort={(key) => setSort((s) => nextSort(s, key))} />
        </div>
        <ApoioSupporters list={list} />
      </section>
    </>
  )
}

/**
 * Aba Apoio do painel do time (ADR 0098): só leitura. O time vê nome e valor
 * de cada apoiador, inclusive de quem ficou oculto no top 10 público.
 */
export default function ApoioTab(): React.JSX.Element {
  const { state, reload } = useLoad(fetchApoioReport, 'apoio')
  return (
    <>
      <p className="text-ds-sm text-secondary">
        Quem apoiou a campanha Coração da Salinha por Pix, com o valor somado. Só o time vê esta lista; a tela pública
        mostra o top 10 sem valores.
      </p>
      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <LoadError text="Não foi possível carregar os apoiadores." onRetry={reload} />}
      {state.status === 'ready' && <ApoioReportView report={state.data} />}
    </>
  )
}
